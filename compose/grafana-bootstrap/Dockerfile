# syntax=docker/dockerfile:1@sha256:4edf897a3ffa55b89f906fc8cc78afdb3f1834cc9c7083565e611a8a7d5fe99e
# SPDX-License-Identifier: MIT
# One-shot job: Viewer service account + token for the aggregation API.
# Python standard library only; the base image is shared with the simulators.
# Base image pinned by digest (multi-arch index); the tag stays for Dependabot, which updates both.
FROM python:3.12.16-slim@sha256:5b5fe805d367f8f5a359ded6ab2652b7f9a206453ee6ee789c0045ba6ec15016

# Apply fixed Debian security packages to the pinned Trixie base.
RUN apt-get update \
 && apt-get install -y --no-install-recommends --only-upgrade \
      'zlib1g=1:1.3.dfsg+really1.3.1-1+deb13u1' libzstd1 login.defs passwd \
      libssl3t64 openssl openssl-provider-legacy libc6 libc-bin \
 && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' libssl3t64)" ge '3.5.10-1~deb13u1' \
 && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' openssl)" ge '3.5.10-1~deb13u1' \
 && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' openssl-provider-legacy)" ge '3.5.10-1~deb13u1' \
 && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' libzstd1)" ge '1.5.7+dfsg-1+deb13u1' \
 && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' passwd)" ge '1:4.17.4-2+deb13u1' \
 && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' login.defs)" ge '1:4.17.4-2+deb13u1' \
 && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' libc6)" ge '2.41-12+deb13u6' \
 && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' libc-bin)" ge '2.41-12+deb13u6' \
 && rm -rf /var/lib/apt/lists/*

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
RUN python -m pip uninstall --yes pip \
 && rm -f /usr/local/lib/python3.*/ensurepip/_bundled/pip-*.whl \
 && useradd --system --uid 10001 --no-create-home --shell /usr/sbin/nologin bootstrap \
 && mkdir -p /var/run/factory/grafana \
 && chown 10001:10001 /var/run/factory/grafana \
 && chmod 0755 /var/run/factory/grafana
WORKDIR /app
COPY --chown=root:root bootstrap.py /app/bootstrap.py
USER 10001
ENTRYPOINT ["python", "/app/bootstrap.py"]
