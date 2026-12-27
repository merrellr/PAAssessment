/* The weekly community prompt card (community-core.js). Shown in an element with id communityPrompt to a signed-in
   member whose company has connected Slack, unless the company switched it off (orgFeatures.slackPrompts). It links
   out to the Slack thread or channel; there is no comment feed on this site. */
(function () {
  'use strict';
  var C = window.CommunityCore, box = document.getElementById('communityPrompt');
  if (!C || !box) return;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function on() { return !(window.PAFeatures && window.PAFeatures.slackPrompts === false); }
  var slack = null;
  function paint() {
    var link = on() && slack ? C.slackLink(slack) : null;
    if (!link) { box.hidden = true; box.innerHTML = ''; return; }
    var p = C.promptFor(new Date());
    box.hidden = false;
    box.innerHTML = '<section class="pa-community" aria-labelledby="paCommH"><p class="pa-community-k">Community in Slack' + (slack.channelName ? ', #' + esc(slack.channelName) : '') + '</p>' +
      '<h2 id="paCommH">This week’s product prompt</h2><p class="pa-community-q">' + esc(p.t) + '</p>' +
      '<a class="pa-community-go" href="' + esc(link) + '" target="_blank" rel="noopener">' + esc(C.linkLabel(slack)) + '<span class="sr-only"> (opens Slack in a new tab)</span></a>' +
      '<p class="pa-community-n">Discussion stays in your company’s Slack workspace.</p></section>';
  }
  window.addEventListener('pa-auth', function (e) {
    if (!e.detail || !window.PAAccount || !window.PAAccount.orgSlack) { slack = null; return paint(); }
    window.PAAccount.orgSlack().then(function (s) { slack = s; paint(); }, function () { slack = null; paint(); });
  });
  window.addEventListener('pa-features', paint);
})();
