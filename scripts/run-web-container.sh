#!/usr/bin/env bash
set -euo pipefail

cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."

web_port=${1:-3000}

sudo systemctl start --no-block docker

deadline=$((SECONDS + 30))

until sudo -n timeout 3s docker info >/dev/null 2>&1; do
  if ((SECONDS >= deadline)); then
    echo "Docker is not ready. Showing startup jobs, service status and logs."

    sudo systemctl list-jobs --no-pager || true

    sudo systemctl status docker containerd --no-pager -l || true

    sudo journalctl -u docker -u containerd -n 40 --no-pager || true

    exit 1
  fi

  sleep 1
done

sudo docker build -f apps/web/Dockerfile -t freshphones-web .

echo "Starting Fresh Phones at http://localhost:$web_port"

sudo docker run --rm -p "127.0.0.1:$web_port:3000" freshphones-web
