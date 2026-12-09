<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Enter recovery code | Toowix</title><link rel="icon" type="image/svg+xml" href="${url.resourcesPath}/img/brand-mark.svg"><#list properties.styles?split(' ') as style><link href="${url.resourcesPath}/${style}" rel="stylesheet"></#list></head>
<body class="toowix-page"><main class="toowix-shell">
<section class="toowix-story" aria-label="Toowix"><img class="toowix-mark" src="${url.resourcesPath}/img/brand-mark.svg" alt="Toowix"><div class="toowix-story-copy"><h1>Verify<br>it&apos;s<br><span>you</span></h1><p>Enter one of your saved<br>recovery codes to continue.</p></div><div class="toowix-waves" aria-hidden="true"></div><p class="toowix-values">PEOPLE&nbsp;&nbsp;&bull;&nbsp;&nbsp; IDEAS&nbsp;&nbsp;&bull;&nbsp;&nbsp; IMPACT</p></section>
<section class="toowix-login" aria-labelledby="kc-page-title"><div class="toowix-login-content"><header><h2 id="kc-page-title">Enter a recovery code</h2><p>${msg("auth-recovery-code-prompt", recoveryAuthnCodesInputBean.codeNumber?c)}</p></header>
<#if message?has_content><div class="toowix-message ${message.type!}" role="alert">${kcSanitize(message.summary)?no_esc}</div></#if>
<form id="kc-recovery-code-login-form" action="${url.loginAction}" method="post" onsubmit="document.getElementById('toowix-next').disabled = true; return true;">
<label for="recoveryCodeInput">Recovery code</label><input id="recoveryCodeInput" class="toowix-plain-input" name="recoveryCodeInput" type="text" inputmode="numeric" autocomplete="one-time-code" autofocus required dir="ltr">
<button id="toowix-next" type="submit">Verify <span aria-hidden="true">&rarr;</span></button>
</form>
<footer class="toowix-footer"><p>Lost your recovery codes?<br>Contact your administrator for help.</p><nav aria-label="Support links"><a href="#">Help</a><i></i><a href="#">Privacy</a><i></i><a href="#">Terms</a></nav></footer></div></section></main></body></html>
