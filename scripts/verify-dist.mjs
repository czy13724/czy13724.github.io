import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { parse } from "node-html-parser";
import { adPaths, siteConfig } from "../src/config/siteConfig.ts";

const origin = new URL(siteConfig.siteURL).origin;
const pages = new Set();
const adPages = [];
const images = new Set();
let links = 0;

for (const file of readdirSync("dist", { recursive: true })) {
	// public/pio 的独立组件没有博客布局。
	if (!file.endsWith(".html") || file === "pio/live2d-host.html") continue;
	const path = `/${file.replace(/index\.html$/, "")}`;
	const page = new URL(path, origin);
	const doc = parse(readFileSync(`dist/${file}`, "utf8"));
	pages.add(path);

	const canonical = doc.querySelectorAll('link[rel="canonical"]');
	assert.equal(canonical.length, 1, file);
	if (path === "/404.html") {
		assert(doc.querySelector('meta[name="robots"][content*="noindex"]'), file);
	} else {
		assert.equal(canonical[0].getAttribute("href"), page.href, file);
	}
	assert.equal(
		doc.querySelectorAll('meta[name="google-adsense-account"]').length,
		1,
		file,
	);
	assert(
		!doc.querySelector('script[src*="adsbygoogle.js"]'),
		`直接加载广告 ${file}`,
	);
	for (const loader of doc.querySelectorAll("script[data-adsense-origin]")) {
		assert.equal(loader.getAttribute("data-adsense-origin"), origin, file);
		adPages.push(path);
	}

	for (const img of doc.querySelectorAll("img[src]")) {
		const url = new URL(img.getAttribute("src"), page);
		if (url.origin !== origin) continue;
		const asset = decodeURIComponent(url.pathname);
		assert(
			statSync(`dist${asset}`, { throwIfNoEntry: false })?.isFile(),
			`${file} 缺图 ${asset}`,
		);
		images.add(asset);
	}
	for (const link of doc.querySelectorAll(".markdown-content a[href]")) {
		const url = new URL(link.getAttribute("href"), page);
		if (
			url.origin !== origin ||
			!url.pathname.startsWith("/posts/") ||
			url.pathname === path
		) continue;
		const post = decodeURIComponent(url.pathname).replace(/\/$/, "");
		assert(existsSync(`dist${post}/index.html`), `${file} 断链 ${post}`);
		links++;
	}
}

for (const path of ["/", "/404.html", "/privacy/", "/archive/"]) {
	assert(pages.has(path), `缺少页面 ${path}`);
}
assert.deepEqual(adPages.sort(), [...adPaths].sort(), "广告页面与清单不符");
assert.equal(
	readFileSync("dist/ads.txt", "utf8"),
	readFileSync("public/ads.txt", "utf8"),
);
console.log(
	`通过 ${pages.size} 页，${images.size} 张站内图片，${links} 条跨文章链接，${adPages.length} 个广告入口`,
);
