/* Lode Runner - Neon Arcade UI layer (2027 redesign)
   Presentation only. Wraps getScreenSize / canvasReSize / canvasEditReSize /
   init so the original layout math, game logic, levels and localStorage
   save format stay untouched. Loaded last; script order is unchanged. */
(function () {
	"use strict";

	var STR = {
		zh: {
			title: "LODE RUNNER", sub: "超級運動員",
			score: "分數", level: "關卡", lives: "生命", gold: "金塊",
			fullscreen: "全螢幕", pixel: "像素", smooth: "平滑", lang: "EN",
			keys: "方向鍵移動 · Z 挖左 · X 挖右 · Esc 暫停",
			digL: "挖左", digR: "挖右", photo: "背景照片"
		},
		en: {
			title: "LODE RUNNER", sub: "TOTAL RECALL",
			score: "SCORE", level: "LEVEL", lives: "LIVES", gold: "GOLD",
			fullscreen: "Fullscreen", pixel: "Pixel", smooth: "Smooth", lang: "繁中",
			keys: "Arrows move · Z dig left · X dig right · Esc pause",
			digL: "DIG L", digR: "DIG R", photo: "Photo"
		}
	};
	var lang = localStorage.getItem("loderunner_neon_lang") || "zh";
	if (!STR[lang]) lang = "zh";
	var pixelMode = localStorage.getItem("loderunner_neon_pixel") === "1";
	var renderScale = 1;
	var els = {};

	function el(tag, cls, parent, text) {
		var e = document.createElement(tag);
		if (cls) e.className = cls;
		if (text != null) e.textContent = text;
		if (parent) parent.appendChild(e);
		return e;
	}

	function buildDom() {
		var hud = document.getElementById("neon-hud");
		var foot = document.getElementById("neon-foot");
		if (!hud || !foot) return;
		els.title = el("div", "neon-title", hud);
		els.stats = el("div", "neon-stats", hud);
		els.score = el("span", "neon-pill", els.stats);
		els.level = el("span", "neon-pill", els.stats);
		els.lives = el("span", "neon-pill neon-lives", els.stats);
		var actions = el("div", "neon-actions", hud);
		els.pixelBtn = el("button", "neon-btn", actions);
		els.langBtn = el("button", "neon-btn", actions);
		els.fsBtn = el("button", "neon-btn", actions);
		els.pixelBtn.type = els.langBtn.type = els.fsBtn.type = "button";
		els.pixelBtn.addEventListener("click", function () { setPixel(!pixelMode); });
		els.langBtn.addEventListener("click", function () { setLang(lang === "zh" ? "en" : "zh"); });
		els.fsBtn.addEventListener("click", toggleFullscreen);
		els.keys = el("span", "keys", foot);
		els.city = el("span", "city", foot);
		els.gold = el("span", "gold", foot);
		buildTouch();
		applyLang();
	}

	function buildTouch() {
		var wrap = document.getElementById("neon-touch");
		if (!wrap) return;
		var pad = el("div", "neon-pad", wrap);
		// grid: [ ] [up] [ ] / [left] [down] [right]
		el("span", null, pad);
		touchBtn(pad, "▲", 38);
		el("span", null, pad);
		touchBtn(pad, "◀", 37);
		touchBtn(pad, "▼", 40);
		touchBtn(pad, "▶", 39);
		var dig = el("div", "neon-dig", wrap);
		els.digL = touchBtn(dig, "", 90);   // Z = dig left
		els.digR = touchBtn(dig, "", 88);   // X = dig right
	}

	function touchBtn(parent, label, keyCode) {
		var b = el("button", "neon-tbtn", parent, label);
		b.type = "button";
		function send(type) {
			var ev;
			try {
				ev = new KeyboardEvent(type, { bubbles: true, cancelable: true });
			} catch (e) {
				ev = document.createEvent("Event");
				ev.initEvent(type, true, true);
			}
			// KeyboardEvent init dict cannot set keyCode; define it directly
			// so the game's handleKeyDown/handleKeyUp see the legacy code.
			Object.defineProperty(ev, "keyCode", { value: keyCode });
			Object.defineProperty(ev, "which", { value: keyCode });
			document.dispatchEvent(ev);
		}
		b.addEventListener("pointerdown", function (e) {
			e.preventDefault();
			if (b.setPointerCapture) { try { b.setPointerCapture(e.pointerId); } catch (err) {} }
			send("keydown");
		});
		["pointerup", "pointercancel", "pointerleave"].forEach(function (t) {
			b.addEventListener(t, function (e) { e.preventDefault(); send("keyup"); });
		});
		b.addEventListener("contextmenu", function (e) { e.preventDefault(); });
		return b;
	}

	function applyLang() {
		var s = STR[lang];
		if (!els.title) return;
		els.title.innerHTML = "";
		els.title.appendChild(document.createTextNode(s.title));
		el("small", null, els.title, s.sub);
		els.pixelBtn.textContent = pixelMode ? s.smooth : s.pixel;
		els.langBtn.textContent = s.lang;
		els.fsBtn.textContent = s.fullscreen;
		els.keys.textContent = s.keys;
		if (els.digL) els.digL.textContent = s.digL;
		if (els.digR) els.digR.textContent = s.digR;
		document.documentElement.lang = (lang === "zh") ? "zh-Hant" : "en";
		updateHud();
	}
	function setLang(next) {
		lang = STR[next] ? next : "zh";
		localStorage.setItem("loderunner_neon_lang", lang);
		applyLang();
	}
	function setPixel(on) {
		pixelMode = !!on;
		localStorage.setItem("loderunner_neon_pixel", pixelMode ? "1" : "0");
		applyLang();
		applyLayout();
	}
	function toggleFullscreen() {
		if (document.fullscreenElement) {
			if (document.exitFullscreen) document.exitFullscreen();
		} else if (document.documentElement.requestFullscreen) {
			document.documentElement.requestFullscreen();
		}
	}

	function pad(n, w) {
		n = String(Math.max(0, Math.floor(n || 0)));
		while (n.length < w) n = "0" + n;
		return n;
	}
	function updateHud() {
		if (!els.score) return;
		var s = STR[lang];
		var score = (typeof window.curScore === "number") ? window.curScore : 0;
		var level = (typeof window.curLevel === "number") ? window.curLevel : 1;
		var lives = (typeof window.runnerLife === "number") ? window.runnerLife : 0;
		var gold = (typeof window.curGetGold === "number") ? window.curGetGold : 0;
		els.score.innerHTML = "";
		el("span", "lbl", els.score, s.score);
		el("b", null, els.score, pad(score, 6));
		els.level.innerHTML = "";
		el("span", "lbl", els.level, s.level);
		el("b", null, els.level, pad(level, 2));
		var hearts = "";
		for (var i = 0; i < Math.min(Math.max(lives, 0), 10); i++) hearts += "♥";
		els.lives.textContent = hearts ? hearts + " " + lives : "—";
		els.lives.title = s.lives;
		els.gold.textContent = s.gold + " " + gold;
		//current city night-photo background (NEON theme only)
		if (els.city) {
			var isNeon = (typeof window.THEME_NEON !== "undefined" &&
			              window.curTheme === window.THEME_NEON);
			if (isNeon && typeof window.neonCityInfo === "function") {
				var c = window.neonCityInfo();
				els.city.textContent = "📍 " + (lang === "zh"
					? c.zh + " · " + c.en
					: c.en + " · " + c.zh) +
					"　" + s.photo + ": " + c.credit + " (Wikimedia Commons)";
			} else {
				els.city.textContent = "";
			}
		}
	}

	/* --- high-resolution stage -------------------------------------------
	   Logical size stays canvasX x canvasY (game coordinates, tileScale).
	   Backing store = logical * renderScale, stage.scale = renderScale,
	   CSS size = display size. EaselJS 0.7.1 pointer conversion divides by
	   (rect size / canvas.width), so mouse/touch land in backing units and
	   hit-testing applies the stage transform back to logical units. */
	function applyLayout() {
		var canvas = document.getElementById("canvas");
		var wrap = document.getElementById("neon-stage-wrap");
		if (!canvas || !wrap) return;
		if (typeof window.canvasX !== "number" || !window.canvasX) return;
		var areaW = wrap.clientWidth, areaH = wrap.clientHeight;
		if (!areaW || !areaH) return;
		var reserve = Math.min(140, 56 * (window.tileScale || 1)); // right icon column
		var displayW = Math.min(areaW - reserve, areaH * window.canvasX / window.canvasY);
		displayW = Math.max(280, displayW);
		var displayH = displayW * window.canvasY / window.canvasX;
		var dpr = window.devicePixelRatio || 1;
		renderScale = Math.min(
			displayW * dpr / window.canvasX,
			3840 / window.canvasX,
			2160 / window.canvasY
		);
		if (pixelMode) renderScale = Math.max(1, Math.round(renderScale));
		renderScale = Math.max(0.5, renderScale);
		var bw = Math.round(window.canvasX * renderScale);
		var bh = Math.round(window.canvasY * renderScale);
		if (canvas.width !== bw || canvas.height !== bh) {
			canvas.width = bw;
			canvas.height = bh;
		}
		canvas.style.width = displayW + "px";
		canvas.style.height = displayH + "px";
		canvas.style.left = Math.max(0, (areaW - reserve - displayW) / 2) + "px";
		canvas.style.top = Math.max(0, (areaH - displayH) / 2) + "px";
		canvas.classList.toggle("neon-pixel", pixelMode);
		var ctx = canvas.getContext("2d");
		if (ctx) ctx.imageSmoothingEnabled = !pixelMode;
		if (window.mainStage) {
			window.mainStage.scaleX = renderScale;
			window.mainStage.scaleY = renderScale;
			window.mainStage.update();
		}
		if (window.scoreStage) {
			window.scoreStage.scaleX = renderScale;
			window.scoreStage.scaleY = renderScale;
		}
	}

	function hudFootHeight() {
		var hud = document.getElementById("neon-hud");
		var foot = document.getElementById("neon-foot");
		return (hud ? hud.offsetHeight : 64) + (foot ? foot.offsetHeight : 40);
	}

	/* --- wrap original entry points (order preserved) ------------------- */
	if (typeof window.getScreenSize === "function") {
		var origGetScreenSize = window.getScreenSize;
		window.getScreenSize = function () {
			var size = origGetScreenSize();
			// Game layout gets the stage area, not the whole window,
			// so its tileScale choice leaves room for HUD + footer.
			return { x: size.x, y: Math.max(320, size.y - hudFootHeight()) };
		};
	}
	["canvasReSize", "canvasEditReSize"].forEach(function (name) {
		if (typeof window[name] !== "function") return;
		var orig = window[name];
		window[name] = function () {
			var rc = orig.apply(this, arguments);
			applyLayout();
			return rc;
		};
	});
	if (typeof window.init === "function") {
		var origInit = window.init;
		window.init = function () {
			origInit.apply(this, arguments);
			document.body.style.background = ""; // let neon gradient show
			applyLayout();
			updateHud();
		};
	}

	buildDom();
	window.addEventListener("resize", applyLayout);
	document.addEventListener("fullscreenchange", function () {
		setTimeout(applyLayout, 60);
	});
	setInterval(function () {
		updateHud();
		// scoreStage is created later on the same canvas; keep its scale synced
		if (window.scoreStage && window.scoreStage.scaleX !== renderScale) {
			window.scoreStage.scaleX = renderScale;
			window.scoreStage.scaleY = renderScale;
		}
		var canvas = document.getElementById("canvas");
		if (canvas) {
			var ctx = canvas.getContext("2d");
			if (ctx && ctx.imageSmoothingEnabled === pixelMode) {
				ctx.imageSmoothingEnabled = !pixelMode;
			}
		}
	}, 250);

	window.NeonUI = {
		applyLayout: applyLayout,
		setLang: setLang,
		setPixel: setPixel,
		getRenderScale: function () { return renderScale; },
		getLang: function () { return lang; }
	};
})();
