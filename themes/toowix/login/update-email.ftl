<#import "user-profile-commons.ftl" as userProfileCommons>
<#import "password-commons.ftl" as passwordCommons>
<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Update email | Toowix</title><link rel="icon" type="image/svg+xml" href="${url.resourcesPath}/img/brand-mark.svg"><#list properties.styles?split(' ') as style><link href="${url.resourcesPath}/${style}" rel="stylesheet"></#list></head>
<body class="toowix-page"><main class="toowix-shell">
<section class="toowix-story" aria-label="Toowix"><img class="toowix-mark" src="${url.resourcesPath}/img/brand-mark.svg" alt="Toowix"><div class="toowix-story-copy"><h1>Update<br>your<br><span>email</span></h1><p>Keep your account<br>details up to date.</p></div><div class="toowix-waves" aria-hidden="true"></div><p class="toowix-values">PEOPLE&nbsp;&nbsp;&bull;&nbsp;&nbsp; IDEAS&nbsp;&nbsp;&bull;&nbsp;&nbsp; IMPACT</p></section>
<section class="toowix-login" aria-labelledby="kc-page-title"><div class="toowix-login-content"><header><h2 id="kc-page-title">Update your email</h2><p>Confirm the email address for your Toowix account.</p></header>
<#if message?has_content><div class="toowix-message ${message.type!}" role="alert">${kcSanitize(message.summary)?no_esc}</div></#if>
<form id="kc-update-email-form" action="${url.loginAction}" method="post">
<@userProfileCommons.userProfileFormFields/>
<@passwordCommons.logoutOtherSessions/>
<#if isAppInitiatedAction??>
<button id="toowix-next" type="submit">Continue <span aria-hidden="true">&rarr;</span></button>
<button type="submit" name="cancel-aia" value="true">${msg("doCancel")}</button>
<#else>
<button id="toowix-next" type="submit">Continue <span aria-hidden="true">&rarr;</span></button>
</#if>
</form>
<footer class="toowix-footer"><p>Only authorized Toowix company accounts<br>can access this service.</p><nav aria-label="Support links"><a href="#">Help</a><i></i><a href="#">Privacy</a><i></i><a href="#">Terms</a></nav></footer></div></section></main></body></html>
