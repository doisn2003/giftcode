// Run in the installed extension dashboard's DevTools Console.
// Read-only. No network requests or cookie values in the output.
(async () => {
  if (!globalThis.chrome?.cookies?.getAll || !chrome.runtime?.getManifest) {
    console.log('Run this in the extension dashboard Console.');
    return;
  }
  const hosts = ['tx88.kiwi', '11bet.gdn'];
  const decode = (value) => { try { return decodeURIComponent(value); } catch { return value; } };
  const inspectUser = (value) => {
    let user;
    try { user = JSON.parse(decode(value)); } catch { return { accepted: false, reason: 'not-json' }; }
    if (!user || typeof user !== 'object') return { accepted: false, reason: 'not-object' };
    const fields = ['id', 'token', 'member_id', 'boping_id', 'uuid', 'username', 'balance'];
    return {
      accepted: typeof user.id === 'number' && typeof user.token === 'string' &&
        (user.member_id !== undefined || user.boping_id !== undefined || user.uuid !== undefined),
      types: Object.fromEntries(fields.map((key) => [key, typeof user[key]])),
    };
  };
  const manifest = chrome.runtime.getManifest();
  const report = {
    diagnosticVersion: 2,
    checkedHosts: hosts,
    extension: { name: manifest.name, version: manifest.version },
    broadHostPermission: await chrome.permissions.contains({ origins: ['*://*/*'] }),
    sites: [],
  };
  for (const host of hosts) {
    const entry = { host, hostPermission: await chrome.permissions.contains({ origins: [`https://${host}/*`] }) };
    try {
      const cookies = await chrome.cookies.getAll({ domain: host });
      const rootCookies = await chrome.cookies.getAll({ url: `https://${host}/` });
      entry.cookieCount = cookies.length;
      entry.rootCookieCount = rootCookies.length;
      entry.authCookies = cookies.filter((c) => ['user', 'is_login'].includes(c.name)).map((c) => ({
        name: c.name, domain: c.domain, path: c.path, storeId: c.storeId,
        httpOnly: c.httpOnly, secure: c.secure, sameSite: c.sameSite, partitioned: !!c.partitionKey,
        ...(c.name === 'user' ? { parser: inspectUser(c.value) } : { acceptedLoginFlag: decode(c.value) === 'true' }),
      }));
      const selected = new Map(rootCookies.map((c) => [c.name, c.value]));
      entry.currentReader = {
        userPresent: selected.has('user'),
        parser: selected.has('user') ? inspectUser(selected.get('user')) : null,
        loginFlag: decode(selected.get('is_login') || '') === 'true',
      };
    } catch (error) {
      entry.errorType = error?.name || 'Error';
      entry.cookieReadFailed = true;
    }
    report.sites.push(entry);
  }
  console.log(JSON.stringify(report, null, 2));
})();
