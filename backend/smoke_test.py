"""Run inside the API container: python smoke_test.py. Only creates/deletes its own test row."""
import json
from urllib.request import Request, urlopen
from urllib.error import HTTPError

def call(method, path, payload=None):
    data = None if payload is None else json.dumps(payload).encode()
    request = Request('http://127.0.0.1:8000/api' + path, data=data, method=method,
                      headers={'Content-Type': 'application/json'})
    try:
        with urlopen(request, timeout=10) as response:
            raw = response.read()
            return response.status, json.loads(raw) if raw else None
    except HTTPError as error:
        return error.code, json.loads(error.read())

assert call('GET', '/health') == (200, {'status': 'ok', 'database': 'connected'})
assert call('POST', '/practices', {'duration_minutes': 0})[0] == 422
assert call('POST', '/practices', {'duration_minutes': 15.5})[0] == 422
assert call('POST', '/practices', {'duration_minutes': 15, 'note': 'x' * 301})[0] == 422
status, row = call('POST', '/practices', {'duration_minutes': 15, 'note': 'API smoke test'})
assert status == 201, (status, row)
try:
    status, records = call('GET', '/practices')
    assert status == 200
    assert any(item['id'] == row['id'] and item['note'] == row['note'] for item in records)
finally:
    assert call('DELETE', f"/practices/{row['id']}")[0] == 204
assert call('DELETE', f"/practices/{row['id']}")[0] == 404
print('PASS: health, validation, PostgreSQL write/read/delete, missing-record response')
