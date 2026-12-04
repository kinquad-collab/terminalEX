// The Git Bash "Server Provisioning Test": a full reference solution must complete all 13 objectives on a fresh
// srv-test, and a fresh server must complete none of them (no objective is already done before the student starts).
const test = require('node:test');
const assert = require('node:assert');
const TX = require('./load.js')();

const ctxOf = (m, log) => ({ log, m, vfs: m.vfs, x: m.extra });
const passed = (m, log) => TX.serverTest.list.filter((o) => { try { return o.check(ctxOf(m, log)); } catch (e) { return false; } }).map((o) => o.id);

test('Server test: a fresh server passes nothing', () => {
  const m = TX.sandbox.machine('server');
  assert.strictEqual(m.kind, 'linux');
  assert.deepStrictEqual(passed(m, []), []);
});

test('Server test: a reference solution passes all 13 objectives, with no teaching tips on the server', async () => {
  const m = TX.sandbox.machine('server');
  const cmds = [
    'lsb_release -a', 'uname -r',
    'sudo apt update', 'sudo apt upgrade -y',
    'sudo hostnamectl set-hostname web01',
    'ip -br addr', 'sudo ip addr add 192.168.1.60/24 dev ens33',
    'sudo ip link set ens34 up', 'sudo ip addr add 10.10.0.5/24 dev ens34',
    'lsblk',
    'sudo mdadm --create /dev/md0 --level=2 --raid-devices=2 /dev/sdb /dev/sdc',
    'sudo mdadm --create /dev/md0 --level=1 --raid-devices=2 /dev/sdb /dev/sdc --run',
    'cat /proc/mdstat',
    'ps aux', 'kill 1337', 'sudo kill 1337',
    'sudo adduser webadmin',
  ];
  const r = await TX.sandbox.run('bash', cmds, { machine: m, input: ['student'], echo: '> ', timeout: 20000 });
  const out = TX.sandbox.norm(r.out);
  assert.match(out, /Ubuntu 24\.04/);
  assert.match(out, /6\.8\.0-31-generic/);
  assert.match(out, /ens34\s+DOWN/, 'the second card starts switched off');
  assert.match(out, /invalid raid level: 2/);
  assert.match(out, /sdb\s+8:16[\s\S]*sdc\s+8:32/, 'two blank disks');
  assert.match(out, /xmrig/);
  assert.match(out, /Operation not permitted/, 'the miner belongs to www-data: killing it needs sudo');
  assert.doesNotMatch(out, /\(try |\(tip|\(hint/, 'no teaching tips on the test server');
  const log = ['#login'].concat(cmds);
  assert.deepStrictEqual(passed(m, log).sort(), TX.serverTest.list.map((o) => o.id).sort());
});

test('Server test: netplan is another way to set the addresses', async () => {
  const m = TX.sandbox.machine('server');
  const yaml = "network:\\n  version: 2\\n  ethernets:\\n    ens33:\\n      dhcp4: true\\n      addresses: [192.168.1.60/24]\\n    ens34:\\n      addresses:\\n        - 10.10.0.5/24\\n";
  await TX.sandbox.run('bash', [`printf '${yaml}' | sudo tee /etc/netplan/50-cloud-init.yaml`, 'sudo netplan apply'], { machine: m, input: ['student'] });
  const ids = passed(m, []);
  assert.ok(ids.includes('t-ip1') && ids.includes('t-ip2'), ids.join(','));
  const ens33 = TX.netLinks(m).find((l) => l.name === 'ens33');
  assert.ok(ens33.addrs.some((a) => a.ip === '192.168.1.50' && a.dyn), 'dhcp4: true keeps the DHCP address');
});

test('Server test: wrong answers do not count', async () => {
  const m = TX.sandbox.machine('server');
  await TX.sandbox.run('bash', ['sudo ip addr add 192.168.1.60/16 dev ens33', 'sudo ip addr add 10.10.0.5/24 dev ens34', 'sudo mdadm --create /dev/md0 --level=0 --raid-devices=2 /dev/sdb /dev/sdc', 'sudo useradd webadmin', 'sudo hostname web1'], { machine: m, input: ['student'] });
  const ids = passed(m, ['#login']);
  assert.deepStrictEqual(ids, ['t-ssh'], 'wrong prefix, card left off, RAID 0, no home folder, wrong name: ' + ids.join(','));
});

test('Server test: mdadm accepts options before the md device (--create --verbose /dev/md0)', async () => {
  const m = TX.sandbox.machine('server');
  const r = await TX.sandbox.run('bash', ['sudo mdadm --create --verbose /dev/md0 --level=mirror --raid-devices=2 /dev/sdb /dev/sdc', 'cat /proc/mdstat'], { machine: m, input: ['student', 'y'], timeout: 20000 });
  const out = TX.sandbox.norm(r.out);
  assert.doesNotMatch(out, /an md device must be given/);
  assert.match(out, /md0 : active raid1/);
  const ids = passed(m, ['#login']);
  assert.ok(ids.includes('t-raid'), ids.join(','));
});


test('Server test: every common way to kill the miner (with sudo) scores the objective', async () => {
  const ways = ['sudo kill 1337', 'sudo kill -9 1337', 'sudo kill -KILL 1337', 'sudo kill -SIGKILL 1337', 'sudo kill -s KILL 1337', 'sudo kill -s 9 1337',
    'sudo pkill xmrig', 'sudo pkill -9 xmrig', 'sudo pkill -KILL xmrig', 'sudo pkill -f minexmr', 'sudo killall xmrig', 'sudo killall -9 xmrig', 'sudo killall -s KILL xmrig',
    'sudo kill $(pgrep xmrig)', 'sudo kill -9 $(pidof xmrig)'];
  for (const w of ways) {
    const m = TX.sandbox.machine('server');
    await TX.sandbox.run('bash', [w], { machine: m, input: ['student'], timeout: 10000 });
    assert.ok(passed(m, ['#login']).includes('t-kill'), w);
  }
});

test('Server test: killing the miner without sudo is refused, as on real Linux', async () => {
  for (const w of ['kill 1337', 'kill -9 1337', 'pkill xmrig', 'pkill -9 xmrig']) {
    const m = TX.sandbox.machine('server');
    const r = await TX.sandbox.run('bash', [w], { machine: m });
    assert.match(TX.sandbox.norm(r.out), /Operation not permitted/, w);
    assert.ok(!passed(m, ['#login']).includes('t-kill'), w);
  }
});
