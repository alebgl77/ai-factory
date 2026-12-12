#!/usr/bin/env bash
# SPDX-License-Identifier: MIT
# Use the same non-destructive demo bootstrap as a local checkout.
set -euo pipefail
cd "$(dirname "$0")/.."
exec python3 scripts/init_demo_env.py
