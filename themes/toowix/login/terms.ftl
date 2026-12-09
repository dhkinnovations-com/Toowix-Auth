<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Terms &amp; Conditions | Toowix</title><link rel="icon" type="image/svg+xml" href="${url.resourcesPath}/img/brand-mark.svg"><#list properties.styles?split(' ') as style><link href="${url.resourcesPath}/${style}" rel="stylesheet"></#list></head>
<body class="toowix-page"><main class="toowix-shell">
<section class="toowix-story" aria-label="Toowix"><img class="toowix-mark" src="${url.resourcesPath}/img/brand-mark.svg" alt="Toowix"><div class="toowix-story-copy"><h1>Before<br>you<br><span>continue</span></h1><p>Please review and accept<br>our terms to proceed.</p></div><div class="toowix-waves" aria-hidden="true"></div><p class="toowix-values">PEOPLE&nbsp;&nbsp;&bull;&nbsp;&nbsp; IDEAS&nbsp;&nbsp;&bull;&nbsp;&nbsp; IMPACT</p></section>
<section class="toowix-login" aria-labelledby="kc-page-title"><div class="toowix-login-content"><header><h2 id="kc-page-title">Terms &amp; Conditions</h2><p>Read the terms below, then accept to continue.</p></header>
<div id="kc-terms-text" style="max-height:260px;overflow-y:auto;padding:16px;margin-bottom:18px;border:2px solid #e3e6f2;border-radius:12px;color:#44506f;font-size:15px;line-height:1.6;">${kcSanitize(msg("termsText"))?no_esc}</div>
<form action="${url.loginAction}" method="post">
<button id="toowix-next" name="accept" type="submit">Accept <span aria-hidden="true">&rarr;</span></button>
<button name="cancel" type="submit">Decline</button>
</form>
<footer class="toowix-footer"><p>Only authorized Toowix company accounts<br>can access this service.</p><nav aria-label="Support links"><a href="#">Help</a><i></i><a href="#">Privacy</a><i></i><a href="#">Terms</a></nav></footer></div></section></main></body></html>
