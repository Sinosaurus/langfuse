# Langfuse Kubernetes deployment

This configuration targets PostgreSQL and an external Redis cluster/service; it intentionally does not deploy PostgreSQL or Redis in-cluster.

## Important

Langfuse v4 uses ClickHouse as part of its observability storage architecture. The current upstream container will require `CLICKHOUSE_URL`, `CLICKHOUSE_MIGRATION_URL`, credentials, and migrations even if no ClickHouse chart resource is deployed. Therefore this initial manifest set is not expected to run successfully until an external ClickHouse is supplied. If your environment has no ClickHouse at all, confirm the exact Langfuse release supports PG-only deployment; this repository's current entrypoint explicitly requires `CLICKHOUSE_URL`.

## Install

1. Replace registry, tag, domain, PostgreSQL host, Redis host/auth, and secrets.
2. Apply secrets and workloads:

```bash
kubectl apply -f deploy/kubernetes/namespace.yaml
kubectl apply -f deploy/kubernetes/secret.example.yaml
kubectl apply -f deploy/kubernetes/web-deployment.yaml
kubectl apply -f deploy/kubernetes/worker-deployment.yaml
kubectl apply -f deploy/kubernetes/web-service.yaml
kubectl apply -f deploy/kubernetes/ingress.yaml
```

Before production use, remove `stringData` and manage credentials through a Secret manager or sealed/external secrets.
