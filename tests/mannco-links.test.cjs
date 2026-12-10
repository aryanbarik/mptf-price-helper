const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../mptf-price-helper.user.js'), 'utf8');
const serviceSource = source.slice(source.indexOf('function normalizeMarketItemName'), source.indexOf('//Creates table, fills it with relevant data.'));
function service(request = () => {throw Error('Unexpected request');}) {
    return vm.runInNewContext(serviceSource + '\nManncoLinkService;', {GM_xmlhttpRequest: request});
}

test('Surgeon Squeezebox includes its effect, unusual quality, and apostrophe slug', () => {
    assert.equal(service().buildUrl("Burning Sensation Taunt: Surgeon's Squeezebox", "Unusual Taunt: Surgeon's Squeezebox"),
        'https://mannco.store/item/440-burning-sensation-unusual-taunt-surgeon-s-squeezebox');
});

test('Strange unusuals retain both quality and effect', () => {
    assert.equal(service().buildUrl('Strange(e) Burning Flames Team Captain', 'Strange(e) Unusual Team Captain'),
        'https://mannco.store/item/440-strange-burning-flames-unusual-team-captain');
});

test('war paints retain their quality and wear without an unusual prefix', () => {
    assert.equal(service().buildUrl('Strange Team Charged War Paint (Minimal Wear)'),
        'https://mannco.store/item/440-strange-team-charged-war-paint-minimal-wear');
});

test('SKU resolution requests full and effect-free names', async () => {
    const requests = [];
    const links = service(options => {
        const sku = decodeURIComponent(options.url.split('/').pop().split('?')[0]);
        requests.push(sku);
        options.onload({status: 200, response: {success: true, name: sku.includes('u3216')
            ? "Burning Sensation Taunt: Surgeon's Squeezebox" : "Unusual Taunt: Surgeon's Squeezebox"}});
    });
    assert.equal(await links.getUrl('30918;5;u3216'), 'https://mannco.store/item/440-burning-sensation-unusual-taunt-surgeon-s-squeezebox');
    assert.deepEqual(requests.sort(), ['30918;5', '30918;5;u3216']);
});

test('failed schema lookups reject instead of sending users to the marketplace home', async () => {
    const links = service(options => options.onload({status: 200, response: {success: false}}));
    await assert.rejects(links.getUrl('17428;11;w2;pk428'), /Could not resolve/);
});

test('named cases omit schema series numbers without changing numbered crates', () => {
    const links = service();
    assert.equal(links.buildUrl('Jungle Jackpot War Paint Case #109'),
        'https://mannco.store/item/440-jungle-jackpot-war-paint-case');
    assert.equal(links.buildUrl('Winter 2025 Cosmetic Case #150'),
        'https://mannco.store/item/440-winter-2025-cosmetic-case');
    assert.equal(links.buildUrl('Mann Co. Supply Crate #1'),
        'https://mannco.store/item/440-mann-co-supply-crate-1');
});

test('Jungle Jackpot SKU resolves to the case page without changing the lookup SKU', async () => {
    let requestedSku;
    const links = service(options => {
        requestedSku = decodeURIComponent(options.url.split('/').pop().split('?')[0]);
        options.onload({status: 200, response: {success: true, name: 'Jungle Jackpot War Paint Case #109'}});
    });
    assert.equal(await links.getUrl('5883;6;c109'), 'https://mannco.store/item/440-jungle-jackpot-war-paint-case');
    assert.equal(requestedSku, '5883;6;c109');
});

test('Steam named case links drop series numbers and preserve filters', () => {
    const normalize = vm.runInNewContext(serviceSource + '\nnormalizeSteamListingUrl;', {URL});
    assert.equal(normalize('https://steamcommunity.com/market/listings/440/Jungle%20Jackpot%20War%20Paint%20Case%20%23109'),
        'https://steamcommunity.com/market/listings/440/Jungle%20Jackpot%20War%20Paint%20Case');
    assert.equal(normalize('https://steamcommunity.com/market/listings/440/Winter%202025%20Cosmetic%20Case%20%23150?filter=test'),
        'https://steamcommunity.com/market/listings/440/Winter%202025%20Cosmetic%20Case?filter=test');
    assert.equal(normalize('https://steamcommunity.com/market/listings/440/Mann%20Co.%20Supply%20Crate%20%231'),
        'https://steamcommunity.com/market/listings/440/Mann%20Co.%20Supply%20Crate%20%231');
    assert.equal(normalize('https://steamcommunity.com/market/listings/440/Strange%20Team%20Charged%20War%20Paint%20(Minimal%20Wear)'),
        'https://steamcommunity.com/market/listings/440/Strange%20Team%20Charged%20War%20Paint%20(Minimal%20Wear)');
});

test('Steam kit links restore Killstreak for all three tiers using the SKU', () => {
    const normalize = vm.runInNewContext(serviceSource + '\nnormalizeSteamListingUrl;', {URL});
    const prefix = 'https://steamcommunity.com/market/listings/440/';
    for (const [tier, shortName, fullName] of [
        [1, 'Shotgun Kit', 'Killstreak Shotgun Kit'],
        [2, 'Specialized Rocket Launcher Kit', 'Specialized Killstreak Rocket Launcher Kit'],
        [3, 'Professional Shotgun Kit', 'Professional Killstreak Shotgun Kit'],
        [3, 'Professional Shotgun Kit Fabricator', 'Professional Killstreak Shotgun Kit Fabricator'],
    ]) {
        assert.equal(decodeURIComponent(normalize(prefix + encodeURIComponent(shortName), `6526;6;uncraftable;kt-${tier};td-199`)), prefix + fullName);
        assert.equal(decodeURIComponent(normalize(prefix + encodeURIComponent(fullName), `6526;6;kt-${tier};td-199`)), prefix + fullName);
    }
    assert.equal(decodeURIComponent(normalize(prefix + encodeURIComponent('Non-Craftable Professional Shotgun Kit'), '6526;6;uncraftable;kt-3;td-199')), prefix + 'Professional Killstreak Shotgun Kit');
});

test('Steam killstreak weapon links put quality first and restore all tiers', () => {
    const normalize = vm.runInNewContext(serviceSource + '\nnormalizeSteamListingUrl;', {URL});
    const prefix = 'https://steamcommunity.com/market/listings/440/';
    for (const [sku, input, expected] of [
        ['426;11;kt-3', 'Professional Strange Eviction Notice', 'Strange Professional Killstreak Eviction Notice'],
        ['426;11;kt-2', 'Specialized Strange Eviction Notice', 'Strange Specialized Killstreak Eviction Notice'],
        ['426;11;kt-1', 'Strange Eviction Notice', 'Strange Killstreak Eviction Notice'],
        ['426;6;kt-3', 'Professional Eviction Notice', 'Professional Killstreak Eviction Notice'],
        ['426;11;kt-3', 'Eviction Notice', 'Strange Professional Killstreak Eviction Notice'],
    ]) {
        const result = normalize(prefix + encodeURIComponent(input), sku);
        assert.equal(decodeURIComponent(result), prefix + expected);
        assert.equal(normalize(result, sku), result);
    }
});

test('Mannco uses Uncraftable and its Crusaders Crossbow spelling for kit links', async () => {
    const links = service(options => options.onload({status: 200, response: {
        success: true, name: "Non-Craftable Professional Killstreak Crusader's Crossbow Kit"
    }}));
    assert.equal(await links.getUrl('6526;6;uncraftable;kt-3;td-305'),
        'https://mannco.store/item/440-uncraftable-professional-killstreak-crusaders-crossbow-kit');
    assert.equal(links.buildUrl('Non-Craftable Specialized Killstreak Shotgun Kit'),
        'https://mannco.store/item/440-uncraftable-specialized-killstreak-shotgun-kit');
    assert.equal(links.buildUrl('Professional Killstreak Crusader’s Crossbow Kit'),
        'https://mannco.store/item/440-professional-killstreak-crusaders-crossbow-kit');
});
