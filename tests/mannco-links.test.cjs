const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../mptf-price-helper.user.js'), 'utf8');
const serviceSource = source.slice(source.indexOf('class ManncoLinkService'), source.indexOf('//Creates table, fills it with relevant data.'));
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
