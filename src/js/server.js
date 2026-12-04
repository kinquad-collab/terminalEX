/* TerminalEX — the Git Bash "Server Provisioning Test".
 * A fresh Ubuntu Server (srv-test, 192.168.1.50) that students reach with ssh from Git Bash and set up in 30 minutes:
 * versions, updates, hostname, IP addresses, RAID 1, processes, a rogue process, a user. No hints: this machine
 * strips the simulator's grey "(tip ...)" asides, and the test panel has no hint or answer buttons.
 * The checks read the server's real state (or commands typed ON the server from a Git Bash tab). */
(function () {
  'use strict';
  const TX = window.TX;
  const G = TX.gb, M = TX.mb;

  const SERVER_PROCS = () => TX.mkProcs([
    { pid: 1, name: 'systemd', cmd: '/sbin/init', rss: 12800, vsz: 167000 },
    { pid: 2, name: 'kthreadd', cmd: '[kthreadd]', rss: 0, vsz: 0 },
    { pid: 298, name: 'systemd-journald', cmd: '/usr/lib/systemd/systemd-journald', rss: 18000, vsz: 49000 },
    { pid: 341, name: 'multipathd', cmd: '/sbin/multipathd -d -s', rss: 27000, vsz: 280000 },
    { pid: 355, name: 'systemd-udevd', cmd: '/usr/lib/systemd/systemd-udevd', rss: 7000, vsz: 25000 },
    { pid: 590, name: 'systemd-networkd', cmd: '/usr/lib/systemd/systemd-networkd', user: 'systemd+', rss: 8800, vsz: 18000 },
    { pid: 601, name: 'systemd-resolved', cmd: '/usr/lib/systemd/systemd-resolved', user: 'systemd+', rss: 13000, vsz: 25000 },
    { pid: 702, name: 'cron', cmd: '/usr/sbin/cron -f -P', rss: 2800, vsz: 9000 },
    { pid: 731, name: 'sshd', cmd: 'sshd: /usr/sbin/sshd -D [listener] 0 of 10-100 startups', rss: 8000, vsz: 15000 },
    { pid: 760, name: 'rsyslogd', cmd: '/usr/sbin/rsyslogd -n -iNONE', user: 'syslog', rss: 5000, vsz: 222000 },
    { pid: 788, name: 'snapd', cmd: '/usr/lib/snapd/snapd', rss: 31000, vsz: 1500000 },
    { pid: 802, name: 'unattended-upgr', cmd: '/usr/bin/python3 /usr/share/unattended-upgrades/unattended-upgrade-shutdown --wait-for-signal', rss: 22000, vsz: 110000 },
    { pid: 1337, name: 'xmrig', cmd: '/tmp/.cache/xmrig -o pool.minexmr.com:443 -u 4AbC...miner --donate-level 1', user: 'www-data', rss: 2400000, vsz: 2900000, cpu: 97.4, hog: 97, threads: 4, stat: 'Rl', start: '03:17' },
    { pid: 1801, name: 'agetty', cmd: '/sbin/agetty -o -p -- \\u --noclear - linux', rss: 2000, vsz: 6000, tty: 'tty1' },
  ]);
  const SERVER_SERVICES = () => [
    { name: 'ssh', desc: 'OpenBSD Secure Shell server', active: true, enabled: true, pid: 731 },
    { name: 'cron', desc: 'Regular background program processing daemon', active: true, enabled: true, pid: 702 },
    { name: 'systemd-networkd', desc: 'Network Configuration', active: true, enabled: true, pid: 590 },
    { name: 'rsyslog', desc: 'System Logging Service', active: true, enabled: true, pid: 760 },
    { name: 'snapd', desc: 'Snap Daemon', active: true, enabled: true, pid: 788 },
    { name: 'mdmonitor', desc: 'MD array monitor', active: false, enabled: true },
    { name: 'ufw', desc: 'Uncomplicated firewall', active: false, enabled: false },
  ];
  function buildServer() {
    const spec = {
      bin: { $link: '/usr/bin', $tgt: ['usr', 'bin'] },
      sbin: { $link: '/usr/sbin', $tgt: ['usr', 'sbin'] },
      lib: { $link: '/usr/lib', $tgt: ['usr', 'lib'] },
      boot: { 'vmlinuz-6.8.0-31-generic': { $size: 14928264 }, 'initrd.img-6.8.0-31-generic': { $size: 68301120 }, grub: { 'grub.cfg': '# GRUB2 config (generated)\nset default="0"\nset timeout=0\n' }, efi: {} },
      dev: { null: '', zero: '', random: '', sda: '', sda1: '', sda2: '', sda3: '', sdb: '', sdc: '', tty: '' },
      etc: {
        hostname: 'srv-test\n',
        hosts: '127.0.0.1\tlocalhost\n127.0.1.1\tsrv-test\n\n# The following lines are desirable for IPv6 capable hosts\n::1     ip6-localhost ip6-loopback\n',
        passwd: 'root:x:0:0:root:/root:/bin/bash\ndaemon:x:1:1:daemon:/usr/sbin:/usr/sbin/nologin\nbin:x:2:2:bin:/bin:/usr/sbin/nologin\nwww-data:x:33:33:www-data:/var/www:/usr/sbin/nologin\nsyslog:x:104:110::/home/syslog:/usr/sbin/nologin\nsshd:x:106:65534::/run/sshd:/usr/sbin/nologin\nstudent:x:1000:1000:Student:/home/student:/bin/bash\n',
        group: 'root:x:0:\nadm:x:4:syslog,student\nsudo:x:27:student\nwww-data:x:33:\nstudent:x:1000:\n',
        shadow: { $file: 'root:*:19800:0:99999:7:::\nstudent:$y$j9T$Q1w...:19900:0:99999:7:::\n', $mode: 0o640 },
        'os-release': 'PRETTY_NAME="Ubuntu 24.04 LTS"\nNAME="Ubuntu"\nVERSION_ID="24.04"\nVERSION="24.04 LTS (Noble Numbat)"\nVERSION_CODENAME=noble\nID=ubuntu\nID_LIKE=debian\nHOME_URL="https://www.ubuntu.com/"\n',
        issue: 'Ubuntu 24.04 LTS \\n \\l\n\n',
        'lsb-release': 'DISTRIB_ID=Ubuntu\nDISTRIB_RELEASE=24.04\nDISTRIB_CODENAME=noble\nDISTRIB_DESCRIPTION="Ubuntu 24.04 LTS"\n',
        fstab: '# <file system> <mount point> <type> <options> <dump> <pass>\nUUID=7d2e4f10-3b6a-4e9c-8a51-2c0f9b3d6e71 /          ext4  defaults 0 1\nUUID=a91c0e3d-1f5b-4c22-9e0a-6f8d2b7c1e44 /boot      ext4  defaults 0 2\nUUID=3A1F-77C2  /boot/efi  vfat  umask=0077 0 1\n',
        'resolv.conf': 'nameserver 127.0.0.53\noptions edns0 trust-ad\nsearch lan\n',
        shells: '/bin/sh\n/bin/bash\n/usr/bin/bash\n',
        timezone: 'Etc/UTC\n',
        mdadm: { 'mdadm.conf': '# mdadm.conf\n#\n# !NB! Run update-initramfs -u after updating this file.\n\nHOMEHOST <system>\nMAILADDR root\n\n# definitions of existing MD arrays\n' },
        netplan: { '50-cloud-init.yaml': { $file: '# This file is generated from information provided by the datasource.\nnetwork:\n  version: 2\n  ethernets:\n    ens33:\n      dhcp4: true\n', $mode: 0o600 } },
        ssh: { sshd_config: 'Port 22\nPermitRootLogin prohibit-password\nPasswordAuthentication yes\n' },
        apt: { 'sources.list': '# Ubuntu sources have moved to /etc/apt/sources.list.d/ubuntu.sources\n' },
      },
      home: { student: { $uid: 'student', $mode: 0o750, '.bashrc': "# ~/.bashrc\nalias ll='ls -alF'\nexport EDITOR=nano\n", '.profile': '# ~/.profile\n' } },
      mnt: {}, opt: {}, srv: {}, run: {}, sys: {}, media: {},
      proc: { cpuinfo: { $gen: 'cpuinfo' }, meminfo: { $gen: 'meminfo' }, uptime: { $gen: 'uptime' }, version: { $gen: 'version' }, loadavg: { $gen: 'loadavg' }, mdstat: { $gen: 'mdstat' }, partitions: { $gen: 'partitions' } },
      root: { $mode: 0o700, '.bashrc': '# root bashrc\n' },
      tmp: { $mode: 0o777, '.cache': { $uid: 'www-data', xmrig: { $size: 6291456, $uid: 'www-data', $mode: 0o755 }, 'config.json': { $file: '{ "pools": [ { "url": "pool.minexmr.com:443" } ] }\n', $uid: 'www-data' } } },
      usr: { bin: {}, sbin: {}, lib: {}, local: { bin: {}, share: {} }, share: {} },
      var: {
        log: {
          syslog: { $file: '', $gen: 'syslog', $mode: 0o640, $uid: 'syslog' },
          'auth.log': { $file: '', $mode: 0o640, $uid: 'syslog' },
          'dpkg.log': 'startup packages configure\n',
        },
        www: { html: { 'index.html': '<!DOCTYPE html>\n<html><body><h1>srv-test</h1></body></html>\n' } },
        tmp: {}, cache: {}, lib: {},
      },
    };
    return TX.build(spec, '');
  }


  TX.defineMachine('server', {
    as: 'linux', // every Linux command works here
    noHints: true,
    build: buildServer, procs: SERVER_PROCS, services: SERVER_SERVICES, users: ['root', 'student'],
    installed: ['curl', 'nano', 'vim', 'wget', 'python3', 'git'], home: ['home', 'student'], ci: false,
    net: { hostname: 'srv-test', ip: '192.168.1.50', mac: '00:0c:29:8a:3c:11', gw: '192.168.1.1', dns: '192.168.1.1', iface: 'ens33', iface2: 'ens34', mac2: '00:0c:29:8a:3c:1b', ip6: 'fe80::20c:29ff:fe8a:3c11' },
    hw: { cpu: 'Intel(R) Xeon(R) Silver 4314 CPU @ 2.40GHz', cores: 4, threads: 4, mhz: 2394, memTotal: 8 * 1024 * 1024, swap: 4 * 1024 * 1024, gpu: 'VMware SVGA II Adapter', board: 'VMware, Inc. VMware Virtual Platform', kernel: '6.8.0-31-generic', os: 'Ubuntu 24.04 LTS', codename: 'noble', server: true },
    disks: [
      { dev: 'sda', model: 'VMware Virtual S', size: G(40), type: 'disk', tran: 'spi', rota: 1, serial: '6000c29a1b2c3d4e',
        parts: [
          { dev: 'sda1', size: G(1), fs: 'vfat', mount: '/boot/efi', used: M(6.1), label: '', uuid: '3A1F-77C2', type: 'EFI System' },
          { dev: 'sda2', size: G(2), fs: 'ext4', mount: '/boot', used: M(190), uuid: 'a91c0e3d-1f5b-4c22-9e0a-6f8d2b7c1e44', type: 'Linux filesystem' },
          { dev: 'sda3', size: G(37), fs: 'ext4', mount: '/', used: G(6.8), uuid: '7d2e4f10-3b6a-4e9c-8a51-2c0f9b3d6e71', type: 'Linux filesystem' },
        ] },
      { dev: 'sdb', model: 'VMware Virtual S', size: G(20), type: 'disk', tran: 'spi', rota: 1, serial: '6000c29f5e6d7c8b', lab: true, parts: [] },
      { dev: 'sdc', model: 'VMware Virtual S', size: G(20), type: 'disk', tran: 'spi', rota: 1, serial: '6000c2913a4b5c6d', lab: true, parts: [] },
    ],
    // Linux generators (incl. /proc/mdstat from storage.js) with this server's own CPU, memory and kernel.
    // Reading /proc/mdstat while an array exists counts as "checking the RAID".
    gens: (m) => {
      const g = TX.MACHINE_KINDS.linux.gens(m);
      const own = TX.machineGens('server', m);
      ['cpuinfo', 'meminfo', 'version', 'syslog'].forEach((k) => { g[k] = own[k]; });
      const md = g.mdstat;
      g.partitions = () => {
        const rows = ['major minor  #blocks  name', ''];
        m.disks.forEach((d, i) => { const maj = 8, base = i * 16; rows.push(`   ${maj}     ${String(base).padStart(4)} ${String(Math.round(d.size / 1024)).padStart(10)} ${d.dev}`); (d.parts || []).forEach((p, j) => rows.push(`   ${maj}     ${String(base + j + 1).padStart(4)} ${String(Math.round(p.size / 1024)).padStart(10)} ${p.dev}`)); });
        Object.keys((m.extra && m.extra.md) || {}).forEach((k, i) => rows.push(`   9     ${String(i).padStart(4)} ${String(Math.round(m.disks[1].size / 1024)).padStart(10)} ${k}`));
        return rows.join('\n') + '\n';
      };
      g.mdstat = () => { if (m.extra && m.extra.md && Object.keys(m.extra.md).length) m.extra.raidViewed = Date.now(); return md(); };
      return g;
    },
  });
  // mdadm --detail on the server also counts as checking the RAID.
  const mdOrig = TX.posixCmds.mdadm;
  TX.posixCmds.mdadm = Object.assign({}, mdOrig, { fn: async (c) => {
    const r = await mdOrig.fn(c);
    if (c.m.key === 'server' && !r && c.args.some((a) => ['--detail', '-D', '--examine', '-E', '--query', '-Q'].includes(a)) && c.m.extra.md && Object.keys(c.m.extra.md).length) c.m.extra.raidViewed = Date.now();
    if (c.m.key === 'server' && !r && c.args.some((a) => a === '--create' || a === '-C')) c.m.extra.raidViewed = 0;
    return r;
  } });

  // ------------------------------------------------------------------ the test
  const T = {
    ran: (t, re) => t.log.some((c) => re.test(c)),
    addr: (t, name, ip, pfx) => { const l = TX.netLinks(t.m).find((k) => k.name === name); return !!l && l.up && l.addrs.some((a) => a.ip === ip && a.pfx === pfx); },
    md0: (t) => (t.x.md || {}).md0,
    // Any ps that lists every user's processes: BSD style with both a and x in any order (aux, faux, auxww, axo, uax),
    // or UNIX style with -e or -A (-e, -ef, -eo ..., -AF, -ely). Also top, htop and pstree.
    allProcs: (line) => {
      if (/(^|[;&|]\s*)(sudo\s+)?(top|htop|pstree)\b/.test(line)) return true;
      return line.split(/[;&|]+/).some((seg) => {
        const w = seg.trim().split(/\s+/); const i = w.findIndex((x) => x === 'ps'); if (i < 0) return false;
        return w.slice(i + 1).some((o) => /^-[a-zA-Z]+$/.test(o) ? /[eA]/.test(o) || (/a/.test(o) && /x/.test(o)) : /^[a-zA-Z]+$/.test(o) && /a/.test(o) && /x/.test(o));
      });
    },
  };
  TX.serverTest = {
    title: 'Server Provisioning Test',
    minutes: 30,
    list: [
      { id: 't-ssh', title: 'Connect to the server', text: 'From this Git Bash window, open a remote shell on the new server srv-test (192.168.1.50). Account: student, password: student.', check: (t) => t.log.includes('#login') },
      { id: 't-ver', title: 'Check the versions', text: 'Find out which Ubuntu release the server runs AND which Linux kernel version it uses.', check: (t) => T.ran(t, /lsb_release|lsb-release|os-release|\/etc\/\S*release|\/etc\/issue|hostnamectl|neofetch|fastfetch/) && T.ran(t, /uname\s+(-\w*[ar]|--all|--kernel-release)|hostnamectl|\/proc\/version|neofetch|fastfetch/) },
      { id: 't-update', title: 'Refresh the package lists', text: 'Download the latest list of available software packages.', check: (t) => !!t.x.aptUpdated },
      { id: 't-upgrade', title: 'Install all updates', text: 'Upgrade every installed package to its newest version.', check: (t) => !!t.x.aptUpgraded },
      { id: 't-host', title: 'Name the server', text: 'This machine is going to be a web server. Change its hostname to web01.', check: (t) => t.m.net.hostname === 'web01' },
      { id: 't-ip1', title: 'Add a static IP address', text: 'Give the server\'s main wired network interface (the one that is already connected) a second, static address: 192.168.1.60 with a /24 subnet.', check: (t) => T.addr(t, t.m.net.iface, '192.168.1.60', 24) },
      { id: 't-ip2', title: 'Second network card', text: 'The server has a second network card that is switched off. Turn it on and give it the address 10.10.0.5/24.', check: (t) => T.addr(t, t.m.net.iface2, '10.10.0.5', 24) },
      { id: 't-disks', title: 'Find the disks', text: 'List every disk and partition in the server. Two of the disks are brand new and empty.', check: (t) => T.ran(t, /\blsblk\b|fdisk\s+-l|\bblkid\b|\blshw\b|parted\s+-l|\/proc\/partitions|\bls\b.*\/dev\/sd/) },
      { id: 't-raid', title: 'Build a RAID 1 mirror', text: 'Combine the two empty disks into a RAID 1 (mirror) array named /dev/md0, so the data survives if one disk dies.', check: (t) => { const r = T.md0(t); return !!r && r.level === 1 && r.devices.map((d) => d.dev).sort().join(',') === 'sdb,sdc'; } },
      { id: 't-raidck', title: 'Check the RAID', text: 'Show the status of your new array and confirm both disks are in it.', check: (t) => !!T.md0(t) && !!t.x.raidViewed },
      { id: 't-ps', title: 'See every process', text: 'List every process running on the server, from all users, not just your own.', check: (t) => t.log.some(T.allProcs) },
      { id: 't-kill', title: 'Stop the intruder', text: 'Something on this server is using almost all of the CPU. Find it and stop it.', check: (t) => !t.m.procs.some((p) => p.name === 'xmrig') },
      { id: 't-user', title: 'Create an admin account', text: 'Create a new user account named webadmin that has its own home directory.', check: (t) => t.m.users.includes('webadmin') && !!t.vfs.get(['home', 'webadmin']) },
    ],
  };
})();
