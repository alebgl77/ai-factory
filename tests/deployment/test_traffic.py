# SPDX-License-Identifier: MIT
"""Exercise the simulator with in-memory gateway and Qdrant responses."""

import asyncio
import unittest
from contextlib import asynccontextmanager
from unittest.mock import AsyncMock, Mock, patch

import httpx

from sim.traffic import traffic


def response(status=200, **body):
    return Mock(status_code=status, text="", json=Mock(return_value=body))


class TrafficTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.client = Mock(get=AsyncMock(), post=AsyncMock(), put=AsyncMock(return_value=response()))
        self.factory = traffic.Factory(self.client)
        self.uc = traffic.BUILTIN[0]
        self.agent = self.uc.agents[0]
        self.counts = traffic.Counters()
        self.enterContext(patch.multiple(
            traffic, COUNTERS=self.counts, QDRANT_POINTS=120, LANGFUSE_HOST="", log=Mock(),
        ))

    async def test_concurrent_tasks_seed_a_shared_index_once(self):
        async def missing(*args, **kwargs):
            await asyncio.sleep(0)  # let all four tasks enter the lookup concurrently
            return response(404)

        self.client.get.side_effect = missing
        self.client.post.side_effect = lambda *a, json, **kw: response(
            data=[{"embedding": [1.0, 0.0]} for _ in json["input"]])
        await asyncio.gather(*(self.factory.ensure_collection(self.uc, self.agent, "kb") for _ in range(4)))
        self.client.get.assert_awaited_once()
        self.assertEqual(self.counts.calls, 2)
        self.assertEqual(self.counts.call_errors, 0)
        self.assertEqual(self.client.put.await_count, 3)  # create and two upserts
        points = [p for call in self.client.put.await_args_list for p in call.kwargs["json"].get("points", [])]
        self.assertEqual([p["id"] for p in points], list(range(120)))

    async def test_partial_seed_is_retried_after_a_failed_upsert(self):
        self.client.get.side_effect = [response(result={"points_count": n}) for n in (3, 100)]
        self.client.put.side_effect = [response(), response(503), response(), response()]
        self.factory.embed = AsyncMock(side_effect=lambda *args: [[0.5]] * len(args[-1]))
        with self.assertRaisesRegex(RuntimeError, "upsert kb: 503"):
            await self.factory.ensure_collection(self.uc, self.agent, "kb")
        self.assertNotIn("kb", self.factory.collections)
        await self.factory.ensure_collection(self.uc, self.agent, "kb")
        self.assertEqual(self.client.put.await_count, 4)
        self.assertEqual(self.factory.collections["kb"], 120)

    async def test_lookup_errors_do_not_start_indexing(self):
        self.client.get.side_effect = [response(503), response(result={"points_count": 120})]
        with self.assertRaisesRegex(RuntimeError, "lookup kb: 503"):
            await self.factory.ensure_collection(self.uc, self.agent, "kb")
        await self.factory.ensure_collection(self.uc, self.agent, "kb")
        self.assertEqual(self.factory.collections["kb"], 120)
        self.client.post.assert_not_awaited()
        self.client.put.assert_not_awaited()

    async def test_failed_calls_count_once_in_their_completion_window(self):
        async def timeout(*args, **kwargs):
            self.counts.reset()  # a summary between dispatch and completion
            raise httpx.ReadTimeout("simulated timeout")

        self.client.post.side_effect = timeout
        with self.assertRaises(httpx.ReadTimeout):
            await self.factory.embed(self.uc, self.agent, "task", ["text"])
        self.client.post.side_effect = [response(503), response(data=[])]
        for error in ("embeddings 503", "unexpected embedding count"):
            with self.assertRaisesRegex(RuntimeError, error):
                await self.factory.embed(self.uc, self.agent, "task", ["text"])
        self.assertEqual((self.counts.calls, self.counts.call_errors), (3, 3))
        self.assertEqual(self.counts.by_alias, {"embed-default": 3})

    async def test_stream_errors_and_truncation_are_not_successes(self):
        chunk = 'data: {"choices":[{"delta":{"content":"hello"}}]}'
        streams = iter([['data: {"error":{"message":"failed"}}', "data: [DONE]"],
                        [chunk], [chunk, "data: [DONE]"]])

        @asynccontextmanager
        async def stream(*args, **kwargs):
            async def lines():
                for line in next(streams):
                    yield line
            yield Mock(status_code=200, aiter_lines=lines)

        self.client.stream = stream
        for _ in range(3):
            await self.factory.run_task(traffic.BUILTIN[2])  # classification, one streamed call
        self.assertEqual((self.counts.tasks, self.counts.task_errors), (3, 2))
        self.assertEqual((self.counts.calls, self.counts.call_errors), (3, 2))
        self.assertEqual(len(self.counts.ttft_ms), 1)

    def test_p95_stays_within_observed_latencies(self):
        self.assertIsNone(traffic._p95([]))
        self.assertEqual(traffic._p95([170]), 170)
        self.assertEqual(traffic._p95([200, 100]), 195)

    async def test_idle_traffic_still_signals_liveness(self):
        with patch.object(traffic, "HEARTBEAT") as heartbeat, \
                patch.object(asyncio, "sleep", side_effect=[None, asyncio.CancelledError]):
            with self.assertRaises(asyncio.CancelledError):
                await traffic.summary_loop([])
            heartbeat.touch.assert_called_once_with()
