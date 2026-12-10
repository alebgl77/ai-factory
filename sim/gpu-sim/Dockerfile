# syntax=docker/dockerfile:1@sha256:4edf897a3ffa55b89f906fc8cc78afdb3f1834cc9c7083565e611a8a7d5fe99e
# SPDX-License-Identifier: MIT
# DCGM-compatible GPU telemetry simulator (standard library only).
# Base image pinned by digest (multi-arch index); the tag stays for Dependabot, which updates both.
FROM python:3.12.16-slim@sha256:191083cdf6c7bda8c76158983163ead5d5cf7b77cf3033e805bb0f5296f51b4b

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

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1
WORKDIR /app
# The simulator uses the standard library only.
RUN python -m pip uninstall --yes pip \
 && rm -f /usr/local/lib/python3.*/ensurepip/_bundled/pip-*.whl \
 && useradd --system --uid 10001 --no-create-home --shell /usr/sbin/nologin gpusim
COPY --chown=root:root gpu_sim.py .
USER 10001
EXPOSE 9400
HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
  CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:9400/healthz', timeout=2)"]
CMD ["python", "gpu_sim.py"]
