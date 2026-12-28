// Opt in locally with npm run phone. Prefer a private Wi-Fi or Ethernet address.
// Never auto-select a wildcard, VPN tunnel or public address.
export function phoneAddress(interfaces) {
  const candidates=[];
  for(const [name,addrs] of Object.entries(interfaces)){
    if(/^(docker|veth|virbr|lo\d*|br-|utun|tun|tap|wg|tailscale|vmnet|vbox|wsl)/i.test(name))continue;
    for (const entry of addrs||[]) {
      if(entry.internal || !['IPv4',4].includes(entry.family))continue;
      if(!/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(entry.address))continue;
      candidates.push({address:entry.address,wifi:/^(wl|wi-?fi|en0)/i.test(name)});
    }
  }
  return candidates.sort((a,b)=>Number(b.wifi)-Number(a.wifi))[0]?.address;
}
