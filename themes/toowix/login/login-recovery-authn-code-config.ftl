<#import "password-commons.ftl" as passwordCommons>
<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Recovery codes | Toowix</title><link rel="icon" type="image/svg+xml" href="${url.resourcesPath}/img/brand-mark.svg"><#list properties.styles?split(' ') as style><link href="${url.resourcesPath}/${style}" rel="stylesheet"></#list></head>
<body class="toowix-page"><main class="toowix-shell">
<section class="toowix-story" aria-label="Toowix"><img class="toowix-mark" src="${url.resourcesPath}/img/brand-mark.svg" alt="Toowix"><div class="toowix-story-copy"><h1>Save your<br>recovery<br><span>codes</span></h1><p>Keep these somewhere safe --<br>each code works only once.</p></div><div class="toowix-waves" aria-hidden="true"></div><p class="toowix-values">PEOPLE&nbsp;&nbsp;&bull;&nbsp;&nbsp; IDEAS&nbsp;&nbsp;&bull;&nbsp;&nbsp; IMPACT</p></section>
<section class="toowix-login" aria-labelledby="kc-page-title"><div class="toowix-login-content"><header><h2 id="kc-page-title">${msg("recovery-code-config-header")}</h2><p>You can use one of these codes to sign in if you lose access to your other methods.</p></header>
<div class="toowix-alert"><strong>${msg("recovery-code-config-warning-title")}</strong><p style="margin:6px 0 0;">${msg("recovery-code-config-warning-message")}</p></div>
<ol id="kc-recovery-codes-list" class="toowix-code-list">
<#list recoveryAuthnCodesConfigBean.generatedRecoveryAuthnCodesList as code>
<li><span>${code?counter}:</span> ${code[0..3]}-${code[4..7]}-${code[8..]}</li>
</#list>
</ol>
<div style="margin-bottom:18px;">
<button id="printRecoveryCodes" type="button" class="toowix-back-button">${msg("recovery-codes-print")}</button>
<button id="downloadRecoveryCodes" type="button" class="toowix-back-button">${msg("recovery-codes-download")}</button>
<button id="copyRecoveryCodes" type="button" class="toowix-back-button">${msg("recovery-codes-copy")}</button>
</div>
<label style="font-weight:400;"><input type="checkbox" id="kcRecoveryCodesConfirmationCheck" name="kcRecoveryCodesConfirmationCheck" onchange="document.getElementById('saveRecoveryAuthnCodesBtn').disabled = !this.checked;"> ${msg("recovery-codes-confirmation-message")}</label>
<form action="${url.loginAction}" id="kc-recovery-codes-settings-form" method="post">
<input type="hidden" name="generatedRecoveryAuthnCodes" value="${recoveryAuthnCodesConfigBean.generatedRecoveryAuthnCodesAsString}">
<input type="hidden" name="generatedAt" value="${recoveryAuthnCodesConfigBean.generatedAt?c}">
<input type="hidden" id="userLabel" name="userLabel" value="${msg("recovery-codes-label-default")}">
<@passwordCommons.logoutOtherSessions/>
<#if isAppInitiatedAction??>
<button class="toowix-action" type="submit" id="saveRecoveryAuthnCodesBtn" disabled>${msg("recovery-codes-action-complete")}</button>
<button class="toowix-back-button" type="submit" name="cancel-aia" value="true" id="cancelRecoveryAuthnCodesBtn">${msg("recovery-codes-action-cancel")}</button>
<#else>
<button class="toowix-action" type="submit" id="saveRecoveryAuthnCodesBtn" disabled>${msg("recovery-codes-action-complete")}</button>
</#if>
</form>
<footer class="toowix-footer"><p>Only authorized Toowix company accounts<br>can access this service.</p><nav aria-label="Support links"><a href="#">Help</a><i></i><a href="#">Privacy</a><i></i><a href="#">Terms</a></nav></footer></div></section></main></body></html>
<script>
<#outputformat "JavaScript">
function copyRecoveryCodes() {
  var tmpTextarea = document.createElement("textarea");
  var codes = document.querySelectorAll("#kc-recovery-codes-list li");
  for (i = 0; i < codes.length; i++) { tmpTextarea.value = tmpTextarea.value + codes[i].innerText + "\n"; }
  document.body.appendChild(tmpTextarea);
  tmpTextarea.select();
  document.execCommand("copy");
  document.body.removeChild(tmpTextarea);
}
var copyButton = document.getElementById("copyRecoveryCodes");
copyButton && copyButton.addEventListener("click", function () { copyRecoveryCodes(); });

function formatCurrentDateTime() {
  var dt = new Date();
  var options = { month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: 'numeric', timeZoneName: 'short' };
  return dt.toLocaleString('en-US', options);
}
function parseRecoveryCodeList() {
  var recoveryCodes = document.querySelectorAll("#kc-recovery-codes-list li");
  var recoveryCodeList = "";
  for (var i = 0; i < recoveryCodes.length; i++) { recoveryCodeList += recoveryCodes[i].innerText + "\r\n"; }
  return recoveryCodeList;
}
function buildDownloadContent() {
  var recoveryCodeList = parseRecoveryCodeList();
  return ${msg("recovery-codes-download-file-header")?c} + "\n\n" + recoveryCodeList + "\n" +
    ${msg("recovery-codes-download-file-description")?c} + "\n\n" +
    ${msg("recovery-codes-download-file-date")?c} + " " + formatCurrentDateTime();
}
function setUpDownloadLinkAndDownload(filename, text) {
  var el = document.createElement('a');
  el.setAttribute('href', 'data:text/plain;charset=utf-8,' + encodeURIComponent(text));
  el.setAttribute('download', filename);
  el.style.display = 'none';
  document.body.appendChild(el);
  el.click();
  document.body.removeChild(el);
}
function downloadRecoveryCodes() { setUpDownloadLinkAndDownload('kc-download-recovery-codes.txt', buildDownloadContent()); }
var downloadButton = document.getElementById("downloadRecoveryCodes");
downloadButton && downloadButton.addEventListener("click", downloadRecoveryCodes);

function buildPrintContent() {
  var recoveryCodeListHTML = document.getElementById('kc-recovery-codes-list').innerHTML;
  var styles = `@page { size: auto; margin-top: 0; } body { width: 480px; } div { list-style-type: none; font-family: monospace } p:first-of-type { margin-top: 48px }`;
  return "<html><style>" + styles + "</style><body>" +
    "<title>kc-download-recovery-codes</title>" +
    "<p>" + ${msg("recovery-codes-download-file-header")?c} + "</p>" +
    "<div>" + recoveryCodeListHTML + "</div>" +
    "<p>" + ${msg("recovery-codes-download-file-description")?c} + "</p>" +
    "<p>" + ${msg("recovery-codes-download-file-date")?c} + " " + formatCurrentDateTime() + "</p>" +
    "</body></html>";
}
function printRecoveryCodes() {
  var w = window.open();
  w.document.write(buildPrintContent());
  w.print();
  w.close();
}
var printButton = document.getElementById("printRecoveryCodes");
printButton && printButton.addEventListener("click", printRecoveryCodes);
</#outputformat>
</script>
