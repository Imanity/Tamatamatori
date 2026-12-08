import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { chmodSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runCodex, runClaude, codexFilesystem } from '../../server/agents.mjs';
import { resolveExecutable } from '../../server/process.mjs';

function processDouble(receive, capture) {
  return (command, args, options) => {
    capture({ command, args, options });
    const child = new EventEmitter(); child.stdin = new PassThrough(); child.stdout = new PassThrough(); child.stderr = new PassThrough();
    child.kill = () => child.emit('close', 1); child.exitCode = null;
    // Exercise pipe boundaries inside Chinese UTF-8 characters as well as JSON tokens.
    const send = (event) => { for (const byte of Buffer.from(JSON.stringify(event) + '\n')) child.stdout.write(Buffer.from([byte])); };
    child.stdin.on('data', (data) => receive(data.toString(), send));
    child.stdin.on('finish', () => receive(null, send));
    return child;
  };
}

test('Codex 适配：初始化、原生 thread、流式文本与恢复参数；不拼接 shell', async () => {
  const session = { id: 'chat' }, events = [], requests = [], invocations = [];
  const spawn = processDouble((line, send) => {
    if (!line) return;
    const request = JSON.parse(line); requests.push(request);
    if (request.method === 'initialize') send({ id: request.id, result: {} });
    if (request.method === 'thread/start' || request.method === 'thread/resume') send({ id: request.id, result: { thread: { id: 'native-thread' } } });
    if (request.method === 'turn/start') {
      send({ id: request.id, result: { turn: { id: 'turn' } } });
      send({ method: 'item/agentMessage/delta', params: { delta: '候选' } });
      send({ method: 'turn/completed', params: { turn: { status: 'completed' } } });
    }
  }, (value) => invocations.push(value));
  const options = { session, message: '含 $(命令) 的摄影需求', cwd: process.cwd(), mcp: { command: 'node', args: [] }, signal: new AbortController().signal, emit: (event) => events.push(event), spawn };
  await runCodex(options); await runCodex(options);
  assert.equal(session.nativeId, 'native-thread'); assert.equal(events[0].text, '候选');
  assert.ok(requests.some((request) => request.method === 'thread/resume'));
  assert.ok(invocations.every((value) => !value.args.includes(options.message)));
  assert.ok(invocations[0].args.includes('default_permissions="tamatamatori"'));
  assert.ok(invocations[0].args.includes('features.plugins=false'));
  const mcp = invocations[0].args.find(value => value.startsWith('mcp_servers='));
  assert.match(mcp,/current_plan=\{approval_mode="approve"\}/);
  assert.match(mcp,/enabled_tools=\[/);
  assert.doesNotMatch(mcp,/shell|filesystem/);
  const permissions = invocations[0].args.find(value => value.startsWith('permissions.tamatamatori='));
  assert.match(permissions, /"~\/\.ssh"="deny"/);
  assert.match(permissions, /network=\{enabled=false\}/);
});

test('Codex 读取权限：程序不在 ~/.codex 时整目录禁止；独立安装在 ~/.codex/packages 时逐项禁止其余内容', () => {
  const home = join(tmpdir(), 'home');
  assert.equal(codexFilesystem({ executable: '/usr/local/bin/codex', home, list: () => assert.fail('不应列目录') }),
    '{":root"="read","~/.codex"="deny","~/.claude"="deny","~/.ssh"="deny"}');
  assert.equal(codexFilesystem({ executable: null, home }), '{":root"="read","~/.codex"="deny","~/.claude"="deny","~/.ssh"="deny"}');
  // A sibling whose name only starts with .codex is not inside it.
  assert.match(codexFilesystem({ executable: join(home, '.codex-old', 'codex'), home, list: () => assert.fail('不应列目录') }), /"~\/\.codex"="deny"/);

  const standalone = join(home, '.codex', 'packages', 'standalone', 'releases', '0.174.0', 'bin', 'codex');
  const rules = codexFilesystem({ executable: standalone, home, list: () => ['auth.json', 'config.toml', 'packages', 'sessions', 'state_5.sqlite'] });
  assert.equal(rules, '{":root"="read","~/.codex/auth.json"="deny","~/.codex/config.toml"="deny","~/.codex/sessions"="deny",'
    + '"~/.codex/state_5.sqlite"="deny","~/.claude"="deny","~/.ssh"="deny"}');
  assert.doesNotMatch(rules, /packages|"~\/\.codex"=/);
  // Without a listing, fall back to the safe whole-directory rule.
  assert.match(codexFilesystem({ executable: standalone, home, list: () => { throw new Error('EACCES'); } }), /"~\/\.codex"="deny"/);
});

test('按 PATH 找到 Codex 并解析符号链接到实际文件', { skip: process.platform === 'win32' && 'Windows 符号链接需要额外权限' }, () => {
  const root = mkdtempSync(join(tmpdir(), 'tmt-exe-'));
  try {
    const real = join(root, 'releases', 'bin'), link = join(root, 'bin');
    mkdirSync(real, { recursive: true }); mkdirSync(link);
    writeFileSync(join(real, 'codex'), '#!/bin/sh\n'); chmodSync(join(real, 'codex'), 0o755);
    writeFileSync(join(link, 'not-executable'), ''); chmodSync(join(link, 'not-executable'), 0o644);
    symlinkSync(join(real, 'codex'), join(link, 'codex'));
    const PATH = [join(root, 'missing'), link].join(':');
    assert.equal(resolveExecutable('codex', { PATH }), realpathSync(join(real, 'codex')));
    assert.equal(resolveExecutable(join(link, 'codex'), { PATH: '' }), realpathSync(join(real, 'codex')));
    assert.equal(resolveExecutable('not-executable', { PATH }), null);
    assert.equal(resolveExecutable('absent', { PATH }), null);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('Claude 适配：结构化文本、工具进度、session 恢复与 CLI 工具约束', async () => {
  const events = [], invocations = [], session = { id: 'chat', nativeId: 'claude-session' };
  const spawn = processDouble((line, send) => {
    if (line !== null) return;
    send({ type: 'stream_event', session_id: 'claude-session', event: { delta: { type: 'text_delta', text: '回复' } } });
    send({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'mcp__tamatamatori__solve' }] } });
    send({ type: 'result', is_error: false });
  }, (value) => invocations.push(value));
  await runClaude({ session, message: '查找', cwd: process.cwd(), mcp: {}, signal: new AbortController().signal, emit: (event) => events.push(event), spawn });
  assert.equal(events[0].text, '回复'); assert.match(events[1].text, /solve/);
  assert.ok(invocations[0].args.includes('--restricted')); assert.ok(invocations[0].args.includes('--resume'));
  assert.equal(invocations[0].args[invocations[0].args.indexOf('--tools') + 1], '');
});
