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


// Students type many different (correct) commands. Every one of these works on real Ubuntu Server 24.04 and must score.
test('Server test: common student variants of every objective score', async () => {
  const RAID = 'sudo mdadm --create /dev/md0 --level=1 --raid-devices=2 /dev/sdb /dev/sdc';
  const ADDUSER_IN = ['student', 'Pass1234!', 'Pass1234!', '', '', '', '', '', 'Y', 'y'];
  const V = {
  't-ver': [['lsb_release -a', 'uname -r'], ['cat /etc/os-release', 'uname -a'], ['hostnamectl'], ['cat /etc/lsb-release', 'uname -r'], ['cat /etc/issue', 'uname -sr'], ['lsb_release -a', 'uname --kernel-release'], ['lsb_release -a', 'cat /proc/version'], ['cat /etc/*release', 'uname -r'], ['lsb_release -a; uname -r'], ['lsb_release -a && uname -r'], ['hostnamectl status'], ['more /etc/os-release', 'uname -r'], ['less /etc/os-release', 'uname -r'], ['grep VERSION /etc/os-release', 'uname -r']],
  't-update': [['sudo apt update'], ['sudo apt-get update'], ['sudo apt update -y'], ['sudo apt-get -y update'], ['sudo apt update && sudo apt upgrade -y'], ['sudo -i', 'apt update', 'exit'], ['sudo su', 'apt update', 'exit'], ['sudo apt -y update']],
  't-upgrade': [['sudo apt upgrade -y'], ['sudo apt-get upgrade -y'], ['sudo apt full-upgrade -y'], ['sudo apt dist-upgrade -y'], ['sudo apt-get dist-upgrade -y'], ['sudo apt upgrade'], ['sudo apt-get upgrade'], ['sudo apt -y upgrade'], ['sudo apt update && sudo apt upgrade -y'], ['sudo apt-get update && sudo apt-get upgrade -y'], ['sudo apt upgrade --yes'], ['sudo apt update -y && sudo apt upgrade -y'], ['sudo apt update; sudo apt upgrade -y'], ['sudo -i', 'apt update', 'apt upgrade -y', 'exit'], ['sudo apt-get update', 'sudo apt-get upgrade'], ['sudo apt update', 'sudo apt list --upgradable', 'sudo apt upgrade -y']],
  't-host': [['sudo hostnamectl set-hostname web01'], ['sudo hostnamectl hostname web01'], ['sudo hostname web01'], ['sudo hostnamectl set-hostname web01 --static'], ['sudo hostnamectl set-hostname "web01"'], ['echo web01 | sudo tee /etc/hostname', 'sudo hostname -F /etc/hostname'], ['sudo -i', 'hostnamectl set-hostname web01', 'exit']],
  't-ip1': [['sudo ip addr add 192.168.1.60/24 dev ens33'], ['sudo ip address add 192.168.1.60/24 dev ens33'], ['sudo ip a add 192.168.1.60/24 dev ens33'], ['sudo ip addr add 192.168.1.60/255.255.255.0 dev ens33'], ['sudo ip addr add dev ens33 192.168.1.60/24'], ['sudo ip -4 addr add 192.168.1.60/24 dev ens33'], ['sudo ip addr add 192.168.1.60/24 brd + dev ens33'], ['sudo ip addr add 192.168.1.60/24 broadcast 192.168.1.255 dev ens33'], ['sudo ip addr add 192.168.1.60/24 dev ens33 label ens33:1'], ['sudo ip address add 192.168.1.60/24 dev ens33'], ['sudo ip addr add local 192.168.1.60/24 dev ens33']],
  't-ip2': [['sudo ip link set ens34 up', 'sudo ip addr add 10.10.0.5/24 dev ens34'], ['sudo ip addr add 10.10.0.5/24 dev ens34', 'sudo ip link set ens34 up'], ['sudo ip l set ens34 up', 'sudo ip a add 10.10.0.5/24 dev ens34'], ['sudo ip link set dev ens34 up', 'sudo ip address add 10.10.0.5/24 dev ens34'], ['sudo ip link set up dev ens34', 'sudo ip addr add 10.10.0.5/24 dev ens34'], ['sudo ip link set ens34 up && sudo ip addr add 10.10.0.5/24 dev ens34'], ['sudo ip link set ens34 up; sudo ip addr add 10.10.0.5/24 dev ens34'], ['sudo ip addr add 10.10.0.5/255.255.255.0 dev ens34', 'sudo ip link set ens34 up'], ['sudo ip link set ens34 up', 'sudo ip addr add 10.10.0.5/24 dev ens34 brd +'], ['sudo ip link set ens34 up', 'sudo ip addr add 10.10.0.5/24 broadcast 10.10.0.255 dev ens34']],
  't-disks': [['lsblk'], ['sudo fdisk -l'], ['lsblk -f'], ['lsblk -a'], ['sudo parted -l'], ['sudo blkid'], ['cat /proc/partitions'], ['ls /dev/sd*'], ['sudo lshw -class disk'], ['lsblk -o NAME,SIZE,TYPE,MOUNTPOINT'], ['sudo lsblk'], ['lsblk -l'], ['sudo fdisk -l | grep sd'], ['ls -l /dev/sd*'], ['sudo lshw -short -C disk']],
  't-raid': [[RAID], ['sudo mdadm --create --verbose /dev/md0 --level=1 --raid-devices=2 /dev/sdb /dev/sdc'], ['sudo mdadm -C /dev/md0 -l 1 -n 2 /dev/sdb /dev/sdc'], ['sudo mdadm -Cv /dev/md0 -l1 -n2 /dev/sdb /dev/sdc'], ['sudo mdadm --create /dev/md0 --level=raid1 --raid-devices=2 /dev/sdb /dev/sdc'], ['sudo mdadm --create /dev/md0 --level=mirror --raid-devices=2 /dev/sdb /dev/sdc'], ['sudo mdadm --create /dev/md0 --level 1 --raid-devices 2 /dev/sdb /dev/sdc'], ['sudo mdadm --create /dev/md0 -l raid1 -n 2 /dev/sd[bc]'], ['sudo mdadm --create /dev/md0 /dev/sdb /dev/sdc --level=1 --raid-devices=2'], ['sudo mdadm --create /dev/md0 --level=1 --raid-devices=2 /dev/sdb /dev/sdc --run'], ['sudo mdadm --create /dev/md0 --level=1 --raid-devices=2 /dev/sdb /dev/sdc --force'], ['sudo mdadm --create /dev/md0 --level=1 --raid-devices=2 --metadata=1.2 /dev/sdb /dev/sdc'], ['sudo mdadm --create /dev/md0 --level=1 -n2 /dev/sdb /dev/sdc'], ['sudo mdadm -C /dev/md0 --level=1 --raid-devices=2 /dev/sd{b,c}'], ['sudo mdadm --verbose --create /dev/md0 --level=1 --raid-devices=2 /dev/sdb /dev/sdc'], ['sudo mdadm --create /dev/md0 --level=1 --raid-devices=2 /dev/sdb /dev/sdc --assume-clean'], ['sudo mdadm --create /dev/md0 -l1 -n2 /dev/sdb /dev/sdc'], ['sudo mdadm --create /dev/md0 --level=1 --raid-disks=2 /dev/sdb /dev/sdc'], ['sudo mdadm --create /dev/md0 --level=1 --raid-devices=2 --name=web /dev/sdb /dev/sdc'], ['sudo -i', 'mdadm --create /dev/md0 --level=1 --raid-devices=2 /dev/sdb /dev/sdc', 'exit'], ['yes | ' + RAID]],
  't-raidck': [[RAID, 'cat /proc/mdstat'], [RAID, 'sudo mdadm --detail /dev/md0'], [RAID, 'sudo mdadm -D /dev/md0'], [RAID, 'sudo mdadm --detail --scan'], [RAID, 'sudo mdadm --query /dev/md0'], [RAID, 'sudo mdadm --query --detail /dev/md0'], [RAID, 'more /proc/mdstat'], [RAID, 'grep md0 /proc/mdstat'], [RAID, 'sudo cat /proc/mdstat'], [RAID, 'sudo mdadm --examine /dev/sdb /dev/sdc'], [RAID, 'sudo mdadm --detail /dev/md0 | grep State'], [RAID, 'sudo mdadm -Q /dev/md0'], [RAID, 'cat /proc/mdstat | grep md0'], [RAID, 'sudo mdadm --misc --detail /dev/md0']],
  't-ps': [['ps aux'], ['ps -ef'], ['ps -e'], ['ps ax'], ['ps -A'], ['ps auxf'], ['ps faux'], ['ps -aux'], ['ps aux | grep xmrig'], ['ps -eo pid,user,%cpu,cmd'], ['ps -e --sort=-%cpu'], ['ps aux --sort=-%cpu | head'], ['sudo ps aux'], ['ps -auxww'], ['ps auxww'], ['top -b -n 1'], ['top -bn1'], ['pstree'], ['ps axo pid,user,cmd'], ['ps -eF'], ['ps -elf'], ['ps -ely'], ['ps aux | less'], ['ps aux | sort -nrk 3 | head'], ['ps -e -o pid,comm'], ['ps -AF'], ['ps uax']],
  't-user': [['sudo useradd -m webadmin'], ['sudo useradd -m -s /bin/bash webadmin'], ['sudo useradd --create-home webadmin'], ['sudo useradd -m -G sudo webadmin'], ['sudo useradd webadmin -m'], ['sudo useradd -m -d /home/webadmin webadmin'], ['sudo adduser webadmin'], ['sudo adduser --disabled-password --gecos "" webadmin'], ['sudo useradd -m webadmin && sudo passwd webadmin'], ['sudo adduser webadmin', 'sudo usermod -aG sudo webadmin'], ['sudo useradd -mG sudo webadmin'], ['sudo useradd -ms /bin/bash webadmin'], ['sudo -i', 'useradd -m webadmin', 'exit'], ['sudo useradd -m -c "Web Admin" webadmin'], ['sudo adduser --home /home/webadmin webadmin']],
};
  const misses = [];
  for (const [id, list] of Object.entries(V)) {
    for (const cmds of list) {
      const m = TX.sandbox.machine('server');
      await TX.sandbox.run('bash', cmds, { machine: m, input: id === 't-user' ? ADDUSER_IN : ['student', 'y', 'y', 'Y'], timeout: 15000 });
      if (!passed(m, ['#login'].concat(cmds)).includes(id)) misses.push(id + ': ' + cmds.join(' ; '));
    }
  }
  assert.deepStrictEqual(misses, []);
});

test('Server test: ssh accepts -l and -p before the host', async () => {
  for (const v of ['ssh -l student 192.168.1.50', 'ssh -p 22 student@192.168.1.50', 'ssh 192.168.1.50 -l student']) {
    const r = await TX.sandbox.run('gitbash', [v, 'hostname', 'exit'], { input: ['yes', 'student'], timeout: 10000 });
    assert.match(TX.sandbox.norm(r.out), /password:\s*srv-test/, v);
  }
});
