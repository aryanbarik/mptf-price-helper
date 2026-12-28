const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../mptf-price-helper.user.js'), 'utf8');
const serviceSource = source.slice(source.indexOf('function normalizeMarketItemName'), source.indexOf('//Creates table, fills it with relevant data.'));
const listing = 'https://steamcommunity.com/market/listings/440/';

function service(names, requests = []) {
    return vm.runInNewContext(serviceSource + '\nSteamLinkService;', {
        URLSearchParams,
        GM_xmlhttpRequest: options => {
            const sku = decodeURIComponent(options.url.split('/').pop().split('?')[0]);
            requests.push(sku);
            options.onload({status: 200, response: {success: sku in names, name: names[sku]}});
        },
    });
}

const translator = {
    '30658;5': 'Unusual Universal Translator',
    '30658;5;u95': 'Magnetic Hat Protector Universal Translator',
};
const translatorUrl = listing + 'Unusual%20Universal%20Translator?appid=440&q=Magnetic+Hat+Protector&sort=0&dir=0';

test('unusuals open the shared Steam page filtered by effect', async () => {
    assert.equal(await service(translator).getUnusualUrl('30658;5;u95'), translatorUrl);
    assert.equal(await service(translator).getUnusualUrl('30658;5;u95;uncraftable'), translatorUrl);
});

test('Strange unusuals keep Strange ahead of Unusual', async () => {
    const links = service({'378;5': 'Unusual Team Captain', '378;5;u13': 'Burning Flames Team Captain'});
    assert.equal(await links.getUnusualUrl('378;5;u13;strange'),
        listing + 'Strange%20Unusual%20Team%20Captain?appid=440&q=Burning+Flames&sort=0&dir=0');
});

test('unusual skins resolve as Unusual and keep killstreak and wear', async () => {
    const links = service({
        '201;5;w3;pk295;kt-3': 'Unusual Professional Killstreak Polter-Guised Sniper Rifle (Field-Tested)',
        '201;5;u702;w3;pk295;kt-3': 'Isotope Professional Killstreak Polter-Guised Sniper Rifle (Field-Tested)',
    });
    const page = 'Unusual%20Professional%20Killstreak%20Polter-Guised%20Sniper%20Rifle%20(Field-Tested)?appid=440&q=Isotope&sort=0&dir=0';
    assert.equal(await links.getUnusualUrl('201;15;u702;w3;pk295;kt-3'), listing + page);
    assert.equal(await links.getUnusualUrl('201;11;u702;w3;pk295;kt-3'), listing + 'Strange%20' + page);
});

test('items without an effect need no lookup, and failed lookups reject', async () => {
    const requests = [];
    const links = service({}, requests);
    assert.equal(await links.getUnusualUrl('5021;6'), null);
    assert.equal(await links.getUnusualUrl('9258;5;uncraftable;td-167'), null);
    assert.deepEqual(requests, []);
    await assert.rejects(links.getUnusualUrl('30658;5;u95'), /Could not resolve/);
});

test('market buttons share pending lookups and Steam retries without opening a stale link', async () => {
    const requests = [];
    const handlers = {};
    const steam = {
        href: listing + 'Wrong',
        classList: {add() {}},
        removeAttribute(key) { delete this[key]; },
        setAttribute(key, value) { this[key] = value; },
        hasAttribute(key) { return key in this; },
        addEventListener(key, handler) { handlers[key] = handler; },
    };
    const backpack = {
        href: 'https://backpack.tf/',
        closest() { return this; },
        classList: {contains: () => false},
        getBoundingClientRect: () => ({height: 0}),
        after() {},
    };
    const ui = source.slice(source.indexOf('class UIService'), source.indexOf('    getDatesArray()'));
    vm.runInNewContext(serviceSource + ui + '}\nUIService.addMarketButtons();', {
        URL, URLSearchParams,
        window: {location: new URL('https://marketplace.tf/items/tf2/30658;5;u95')},
        document: {
            querySelectorAll: () => [backpack, steam],
            querySelector: () => null,
            createElement: () => ({...steam, addEventListener() {}}),
        },
        Logger: {log() {}},
        GM_xmlhttpRequest: options => requests.push(options),
    });
    const click = () => {
        let prevented = false;
        handlers.click({preventDefault() { prevented = true; }});
        return prevented;
    };
    assert.equal(steam.href, undefined);
    assert.equal(click(), true);
    assert.equal(requests.length, 2);
    requests.forEach(request => request.ontimeout());
    await new Promise(setImmediate);
    assert.match(steam.title, /retry/);
    assert.equal(click(), true);
    assert.equal(requests.length, 4);
    for (const request of requests.slice(2)) {
        const sku = decodeURIComponent(new URL(request.url).pathname.split('/').pop());
        request.onload({status: 200, response: {success: true, name: translator[sku]}});
    }
    await new Promise(setImmediate);
    assert.equal(steam.href, translatorUrl);
    assert.equal(click(), false);
});
