import { test } from "node:test";
import assert from "node:assert/strict";
import { mentions, parseFeed } from "./parse.ts";

const xml = `<rss><channel>
<item><title><![CDATA[BBCA bagikan dividen]]></title><link>https://example.com/a</link>
<pubDate>Sat, 26 Dec 2026 08:00:00 +0700</pubDate><description><![CDATA[<img src=x onerror=alert(1)> Bank Central Asia]]></description></item>
<item><title>bad link</title><link>javascript:alert(1)</link><pubDate>Sat, 26 Dec 2026 08:00:00 +0700</pubDate></item>
</channel></rss>`;

test("parses items, strips markup and rejects unsafe links", () => {
  const items = parseFeed(xml, "Test");
  assert.equal(items.length, 1);
  assert.equal(items[0].summary, "Bank Central Asia");
  assert.equal(items[0].category, "corporate action");
  assert.ok(mentions(items[0], "BBCA"));
  assert.ok(mentions(items[0], "XXXX", "PT Bank Central Asia Tbk"));
  assert.ok(!mentions(items[0], "BBRI"));
});
