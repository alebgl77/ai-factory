# syntax=docker/dockerfile:1@sha256:4edf897a3ffa55b89f906fc8cc78afdb3f1834cc9c7083565e611a8a7d5fe99e
# SPDX-License-Identifier: MIT
# Aggregation API of the Virtual AI Factory.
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
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    FACTORY_CONFIG_DIR=/config \
    FACTORY_STATE_DIR=/data

WORKDIR /app
# Hash-pinned lock (direct + transitive) compiled from requirements.in: pip refuses any file
# whose hash differs and any dependency missing from the lock.
COPY requirements.txt ./
# The optional build secret "build_ca" holds extra CA certificates for TLS-intercepting
# corporate proxies; it is never written to an image layer.
# pip and its bundled bootstrap wheel are build tools only.
RUN --mount=type=secret,id=build_ca,required=false \
    set -eu; \
    if [ -s /run/secrets/build_ca ]; then \
      cat /etc/ssl/certs/ca-certificates.crt /run/secrets/build_ca > /tmp/ca.pem; \
      export PIP_CERT=/tmp/ca.pem; \
    fi; \
    pip install --no-compile --require-hashes -r requirements.txt; \
    python -m pip uninstall --yes pip; \
    rm -f /usr/local/lib/python3.*/ensurepip/_bundled/pip-*.whl; \
    rm -f /tmp/ca.pem; \
    groupadd --system --gid 10001 factory; \
    useradd --system --uid 10001 --gid factory --no-create-home --shell /usr/sbin/nologin factory; \
    mkdir -p /data /config; \
    chown factory:factory /data

COPY --chown=root:root app ./app
COPY --chown=root:root ai_factory_workbench ./ai_factory_workbench

USER 10001
EXPOSE 8000
VOLUME ["/data"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD ["python", "-c", "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8000/api/v1/health', timeout=4).status == 200 else 1)"]

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--no-server-header", "--no-access-log"]
