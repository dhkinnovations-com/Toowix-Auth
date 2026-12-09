<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Choose a sign-in method | Toowix</title><link rel="icon" type="image/svg+xml" href="${url.resourcesPath}/img/brand-mark.svg"><#list properties.styles?split(' ') as style><link href="${url.resourcesPath}/${style}" rel="stylesheet"></#list></head>
<body class="toowix-page"><main class="toowix-shell">
<section class="toowix-story" aria-label="Toowix"><img class="toowix-mark" src="${url.resourcesPath}/img/brand-mark.svg" alt="Toowix"><div class="toowix-story-copy"><h1>Choose how<br>to<br><span>continue</span></h1><p>Pick the sign-in method<br>you&apos;d like to use.</p></div><div class="toowix-waves" aria-hidden="true"></div><p class="toowix-values">PEOPLE&nbsp;&nbsp;&bull;&nbsp;&nbsp; IDEAS&nbsp;&nbsp;&bull;&nbsp;&nbsp; IMPACT</p></section>
<section class="toowix-login" aria-labelledby="kc-page-title"><div class="toowix-login-content"><header><h2 id="kc-page-title">${msg("loginChooseAuthenticator")}</h2><p>Select a method to finish signing in.</p></header>
<#if message?has_content><div class="toowix-message ${message.type!}" role="alert">${kcSanitize(message.summary)?no_esc}</div></#if>
<form id="kc-select-credential-form" action="${url.loginAction}" method="post">
<div class="toowix-method-list">
<#list auth.authenticationSelections as authenticationSelection>
<button class="toowix-method" type="submit" name="authenticationExecution" value="${authenticationSelection.authExecId}">
<span class="toowix-method-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/></svg></span>
<span class="toowix-method-body"><span class="toowix-method-title">${msg('${authenticationSelection.displayName}')}</span><span class="toowix-method-desc">${msg('${authenticationSelection.helpText}')}</span></span>
</button>
</#list>
</div>
</form>
<footer class="toowix-footer"><p>Only authorized Toowix company accounts<br>can access this service.</p><nav aria-label="Support links"><a href="#">Help</a><i></i><a href="#">Privacy</a><i></i><a href="#">Terms</a></nav></footer></div></section></main></body></html>
