<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Sign out | Toowix</title><link rel="icon" type="image/svg+xml" href="${url.resourcesPath}/img/brand-mark.svg"><#list properties.styles?split(' ') as style><link href="${url.resourcesPath}/${style}" rel="stylesheet"></#list></head>
<body class="toowix-page"><main class="toowix-shell">
<section class="toowix-story" aria-label="Toowix"><img class="toowix-mark" src="${url.resourcesPath}/img/brand-mark.svg" alt="Toowix"><div class="toowix-story-copy"><h1>See you<br>again<br><span>soon</span></h1><p>Confirm to sign out of<br>your Toowix account.</p></div><div class="toowix-waves" aria-hidden="true"></div><p class="toowix-values">PEOPLE&nbsp;&nbsp;&bull;&nbsp;&nbsp; IDEAS&nbsp;&nbsp;&bull;&nbsp;&nbsp; IMPACT</p></section>
<section class="toowix-login" aria-labelledby="kc-page-title"><div class="toowix-login-content"><header><h2 id="kc-page-title">Sign out of Toowix?</h2><p>${msg("logoutConfirmHeader")}</p></header>
<form action="${url.logoutConfirmAction}" onsubmit="document.getElementById('toowix-next').disabled = true; return true;" method="post">
<input type="hidden" name="session_code" value="${logoutConfirm.code}">
<button id="toowix-next" name="confirmLogout" type="submit">Sign out <span aria-hidden="true">&rarr;</span></button>
</form>
<#if !logoutConfirm.skipLink && (client.baseUrl)?has_content><div class="toowix-link-row"><a href="${client.baseUrl}">${msg("backToApplication")}</a></div></#if>
<footer class="toowix-footer"><p>Only authorized Toowix company accounts<br>can access this service.</p><nav aria-label="Support links"><a href="#">Help</a><i></i><a href="#">Privacy</a><i></i><a href="#">Terms</a></nav></footer></div></section></main></body></html>
