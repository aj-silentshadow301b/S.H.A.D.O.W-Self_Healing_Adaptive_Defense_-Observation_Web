"""Bound request bodies and apply a rolling, per-client budget to both POST routes."""

from collections import OrderedDict, deque
from time import monotonic

from starlette.responses import JSONResponse


class RequestLimits:
    def __init__(self, app, limit=30, window=60, max_body=32768, max_clients=8192):
        self.app = app
        self.limit = limit
        self.window = window
        self.max_body = max_body
        self.max_clients = max_clients
        self.clients = OrderedDict()

    def allow(self, client):
        now = monotonic()
        threshold = now - self.window
        while self.clients and next(iter(self.clients.values()))[-1] <= threshold:
            self.clients.popitem(last=False)
        requests = self.clients.get(client)
        if requests is None:
            if len(self.clients) >= self.max_clients:
                return False
            requests = self.clients[client] = deque()
        while requests and requests[0] <= threshold:
            requests.popleft()
        if len(requests) >= self.limit:
            return False
        requests.append(now)
        self.clients.move_to_end(client)
        return True

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] != "POST":
            return await self.app(scope, receive, send)
        if not self.allow((scope.get("client") or ("unknown", 0))[0]):
            response = JSONResponse(
                {"detail": "Request limit reached. Try again in one minute."},
                429,
                headers={"Retry-After": str(self.window)},
            )
            return await response(scope, receive, send)
        body = bytearray()
        while True:
            event = await receive()
            if event["type"] == "http.disconnect":
                return
            block = event.get("body", b"")
            if len(body) + len(block) > self.max_body:
                response = JSONResponse({"detail": "Request is too large."}, 413)
                return await response(scope, receive, send)
            body.extend(block)
            if not event.get("more_body"):
                break

        async def replay():
            nonlocal body
            if body is None:
                return await receive()
            data, body = body, None
            return {"type": "http.request", "body": bytes(data), "more_body": False}

        return await self.app(scope, replay, send)
