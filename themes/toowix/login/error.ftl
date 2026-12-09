<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Sign-in failed | Toowix</title><link rel="icon" type="image/svg+xml" href="${url.resourcesPath}/img/brand-mark.svg"><#list properties.styles?split(' ') as style><link href="${url.resourcesPath}/${style}" rel="stylesheet"></#list></head>
<body class="toowix-page"><main class="toowix-shell">
<section class="toowix-story" aria-label="Toowix"><img class="toowix-mark" src="${url.resourcesPath}/img/brand-mark.svg" alt="Toowix"><div class="toowix-story-copy"><h1>Something<br>went<br><span>wrong</span></h1><p>We couldn&apos;t complete<br>your sign-in.</p></div><div class="toowix-waves" aria-hidden="true"></div><p class="toowix-values">PEOPLE&nbsp;&nbsp;&bull;&nbsp;&nbsp; IDEAS&nbsp;&nbsp;&bull;&nbsp;&nbsp; IMPACT</p></section>
<section class="toowix-login" aria-labelledby="kc-page-title"><div class="toowix-login-content"><header><h2 id="kc-page-title">Sign-in failed</h2><p>Something interrupted your sign-in. You can try again below.</p></header>
<div class="toowix-message error" role="alert">${kcSanitize(message.summary)?no_esc}</div>
<#if traceId??><p class="toowix-instruction" id="traceId">${msg("traceIdSupportMessage", traceId)}</p></#if>
<#if client?? && client.baseUrl?has_content>
<a id="backToApplication" class="toowix-forgot" href="${client.baseUrl}">${msg("backToApplication")}</a>
<#elseif url.loginUrl??>
<a id="backToApplication" class="toowix-forgot" href="${url.loginUrl}">Back to sign in</a>
</#if>
<footer class="toowix-footer"><p>Still stuck? Contact your administrator for help.</p><nav aria-label="Support links"><a href="#">Help</a><i></i><a href="#">Privacy</a><i></i><a href="#">Terms</a></nav></footer></div></section></main></body></html>
