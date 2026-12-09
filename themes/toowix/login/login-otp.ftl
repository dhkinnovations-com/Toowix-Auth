<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Enter code | Toowix</title><link rel="icon" type="image/svg+xml" href="${url.resourcesPath}/img/brand-mark.svg"><#list properties.styles?split(' ') as style><link href="${url.resourcesPath}/${style}" rel="stylesheet"></#list></head>
<body class="toowix-page"><main class="toowix-shell">
<section class="toowix-story" aria-label="Toowix"><img class="toowix-mark" src="${url.resourcesPath}/img/brand-mark.svg" alt="Toowix"><div class="toowix-story-copy"><h1>Verify<br>it&apos;s<br><span>you</span></h1><p>Enter the code from your<br>authenticator app to continue.</p></div><div class="toowix-waves" aria-hidden="true"></div><p class="toowix-values">PEOPLE&nbsp;&nbsp;&bull;&nbsp;&nbsp; IDEAS&nbsp;&nbsp;&bull;&nbsp;&nbsp; IMPACT</p></section>
<section class="toowix-login" aria-labelledby="kc-page-title"><div class="toowix-login-content"><header><h2 id="kc-page-title">Enter your code</h2><p>Open your authenticator app and enter the current 6-digit code.</p></header>
<#if message?has_content><div class="toowix-message ${message.type!}" role="alert">${kcSanitize(message.summary)?no_esc}</div></#if>
<form id="kc-otp-login-form" action="${url.loginAction}" method="post" onsubmit="document.getElementById('toowix-next').disabled = true; return true;">
<#if otpLogin.userOtpCredentials?size gt 1>
<label>Authenticator</label>
<div class="toowix-method-list">
<#list otpLogin.userOtpCredentials as otpCredential>
<label class="toowix-method"><input type="radio" name="selectedCredentialId" value="${otpCredential.id}" <#if otpCredential.id == otpLogin.selectedCredentialId>checked</#if>><span class="toowix-method-body"><span class="toowix-method-title">${otpCredential.userLabel}</span></span></label>
</#list>
</div>
</#if>
<label for="otp">Authenticator code</label><input id="otp" class="toowix-plain-input" name="otp" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="one-time-code" autofocus required placeholder="123456" dir="ltr">
<button id="toowix-next" type="submit">Verify <span aria-hidden="true">&rarr;</span></button>
</form>
<footer class="toowix-footer"><p>Lost access to your authenticator app?<br>Contact your administrator for help.</p><nav aria-label="Support links"><a href="#">Help</a><i></i><a href="#">Privacy</a><i></i><a href="#">Terms</a></nav></footer></div></section></main></body></html>
