// Drives the real account-menu.js (the Profile menu on every page but the dashboard) against the fake Firebase.
const out = [];
const scn = window.__scn;
const t = (label, ok, extra) => out.push((ok ? 'PASS ' : 'FAIL ') + '[' + scn + '] ' + label + (ok || !extra ? '' : '   [' + extra + ']'));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const $ = (id) => document.getElementById(id);
const labels = () => Array.prototype.slice.call(document.querySelectorAll('#paAccountMenu .pa-acct-item')).map(a => a.textContent.trim());
const key = (k) => document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));

(async function run(){
  try {
    await sleep(400);
    const welcomeCalls = () => window.__calls.filter(c => c.action === 'welcome');
    const stored = () => { try { return localStorage.getItem('pa_welcomed_uNew'); } catch (e) { return null; } };
    const menuOff = /menu-off/.test(location.pathname);
    if (menuOff){
      t('with the menu switched off, no Profile button is drawn', !$('paAccount') && !document.querySelector('.pa-acct-btn'));
      t('but a brand new account still asks for its welcome email, once', welcomeCalls().length === 1 && welcomeCalls()[0].idToken === 'tok', JSON.stringify(window.__calls));
    } else if (scn === 'newaccount'){
      t('a brand new account asks for the welcome email, once, with its sign in token', welcomeCalls().length === 1 && welcomeCalls()[0].idToken === 'tok' && Object.keys(welcomeCalls()[0]).sort().join() === 'action,callback,idToken', JSON.stringify(window.__calls));
      t('and remembers it was done', stored() === '1');
      t('the Profile menu still appears as normal', !!$('paAccountBtn'));
    } else if (/^adminjoin/.test(scn) || scn === 'membernew'){
      const adminCalls = () => window.__calls.filter(c => c.action === 'adminWelcome');
      const key = () => { try { return localStorage.getItem('pa_adminwelcomed_uJoin_orgA'); } catch (e) { return null; } };
      if (scn === 'adminjoinnew'){
        t('a person who has just joined a company as its admin asks for the admin welcome, once, naming the company', adminCalls().length === 1 && adminCalls()[0].org === 'orgA' && adminCalls()[0].idToken === 'tok' && Object.keys(adminCalls()[0]).sort().join() === 'action,callback,idToken,org', JSON.stringify(window.__calls));
        t('and remembers it was done', key() === '1');
        t('it does not also treat them as a brand new account (they signed up 40 days ago)', window.__calls.filter(c => c.action === 'welcome').length === 0);
      } else if (scn === 'adminjoinold'){ t('an admin who joined ten days ago does not ask', adminCalls().length === 0);
      } else if (scn === 'adminjoinremoved'){ t('an admin whose membership has ended does not ask', adminCalls().length === 0);
      } else if (scn === 'membernew'){ t('a plain member does not ask for the admin welcome', adminCalls().length === 0);
      } else if (scn === 'adminjoindone'){ t('an admin already welcomed on this browser does not ask again', adminCalls().length === 0);
      } else if (scn === 'adminjoinfail' || scn === 'adminjoindown'){ t('if the script reports a problem or cannot be reached it is not marked done, so a later page load tries again', adminCalls().length === 1 && key() === null);
      } else if (scn === 'adminjoinlate'){
        t('nothing is asked until the membership exists', adminCalls().length === 0);
        window.__store['memberships/uJoin'] = window.__lateMembership;
        window.dispatchEvent(new Event('pa-membership-changed')); await sleep(150);
        t('when the invitation page announces the new membership, the welcome is requested straight away', adminCalls().length === 1 && adminCalls()[0].org === 'orgA', JSON.stringify(window.__calls));
        window.dispatchEvent(new Event('pa-membership-changed')); await sleep(100);
        t('announcing it again asks nothing more', adminCalls().length === 1);
      }
    } else if (/^terms/.test(scn)){
      const dlg = () => $('pa-terms');
      if (scn === 'termsold' || scn === 'termsdecline' || scn === 'termsnorecord' || scn === 'termsv3'){
        t('an account without the current Agreement version is asked, in a dialog', !!dlg() && dlg().getAttribute('role') === 'dialog' && dlg().getAttribute('aria-modal') === 'true');
        t('it shows the version and effective date', /Version 4, effective December 31, 2026/.test(dlg().querySelector('.pt-date').textContent));
        t('it lists what changed', dlg().querySelectorAll('.pt-body > ul:not(.pt-links) li').length === 5);
        t('it links to the full Agreement and the Subprocessors page', !!dlg().querySelector('a[href="https://www.productadvisory.co/agreement"]') && !!dlg().querySelector('a[href="https://www.productadvisory.co/subprocessors"]'));
        t('"Accept and continue" has the focus, and Sign out is there', document.activeElement === dlg().querySelector('.pt-yes') && /Accept and continue/.test(dlg().querySelector('.pt-yes').textContent) && /Sign out/.test(dlg().querySelector('.pt-no').textContent));
        t('the wording says updated only to someone who agreed before', scn === 'termsv3' ? /updated/.test(dlg().querySelector('h2').textContent) : /Please review/.test(dlg().querySelector('h2').textContent));
        t('no dashes in what it says', !/[\u2010-\u2015-]/.test(dlg().innerText));
        dlg().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await sleep(50);
        t('Escape does not dismiss it', !!dlg());
        if (scn !== 'termsdecline'){
          dlg().querySelector('.pt-yes').click(); await sleep(200);
          const rec = window.__store['progress/uT'];
          t('Accept and continue saves the version and time on their record, and keeps everything else', rec && rec.acceptedAgreementVersion === 'Version 4' && !!Date.parse(rec.acceptedAgreementAt) && !!Date.parse(rec.agreedToTermsAt) && (scn === 'termsnorecord' || (rec.profile && rec.profile.jobTitle === 'PM')), JSON.stringify(rec));
          t('and the dialog goes away', !dlg());
        } else {
          dlg().querySelector('.pt-no').click(); await sleep(300);
          t('"Sign out" signs them out without saving an agreement', !window.__store['progress/uT'].acceptedAgreementVersion && !dlg());
        }
      } else if (scn === 'termsagreed'){ t('an account that accepted this version is not asked', !dlg());
      } else if (scn === 'termsjustmade'){ t('a brand new account is not asked (its sign up page saves the agreement)', !dlg());
      }
      const u = { metadata: { creationTime: new Date(Date.now() - 864e5).toUTCString() } };
      t('the rule: no record or no version means ask; this version means not', window.PATermsNeeded(null, u, Date.now()) === true && window.PATermsNeeded({}, u, Date.now()) === true && window.PATermsNeeded({ acceptedAgreementVersion: 'Version 4' }, u, Date.now()) === false);
      t('an older version, or only the old agreement date, means ask again', window.PATermsNeeded({ acceptedAgreementVersion: 'Version 3' }, u, Date.now()) === true && window.PATermsNeeded({ agreedToTermsAt: '2026-12-31T00:00:00Z' }, u, Date.now()) === true);
    } else if (scn === 'oldaccount'){
      t('an account made ten days ago does not ask', window.__calls.length === 0);
      t('the menu is unaffected', !!$('paAccountBtn'));
    } else if (scn === 'welcomedone'){
      t('an account already welcomed on this browser does not ask again', window.__calls.length === 0);
    } else if (scn === 'welcomefail'){
      t('if the script reports a problem it is not marked done, so a later page load tries again', welcomeCalls().length === 1 && stored() === null);
      t('and the page is unaffected', !!$('paAccountBtn'));
    } else if (scn === 'welcomedown'){
      t('if the script cannot be reached it is not marked done either', welcomeCalls().length === 1 && stored() === null);
      t('and the page is unaffected', !!$('paAccountBtn'));
    } else if (scn === 'signedout'){
      t('nobody signed in: no Profile button at all', !$('paAccount') && !document.querySelector('.pa-acct-btn'));
    } else {
      const btn = $('paAccountBtn');
      t('a signed in person sees a Profile button', !!btn && /Profile/.test(btn.textContent));
      t('it sits inside the page column, top right', !!btn && $('paAccount').parentNode.classList.contains('wrap') && $('paAccount').style.right === '16px');
      t('the menu starts closed and the button says so', $('paAccountMenu').hidden && btn.getAttribute('aria-expanded') === 'false' && btn.getAttribute('aria-haspopup') === 'true');
      btn.click();
      t('clicking opens it', !$('paAccountMenu').hidden && btn.getAttribute('aria-expanded') === 'true');
      const name = $('paAccountMenu').querySelector('.pa-acct-name').textContent, email = $('paAccountMenu').querySelector('.pa-acct-email').textContent;
      const L = labels();
      if (scn === 'noname') t('with no display name, the part of the email before the @ is used', name === 'pat.jones' && email === 'pat.jones@x.com', name + ' / ' + email);
      else t('it shows who is signed in', name.length > 0 && /@x\.com$/.test(email), name + ' / ' + email);
      t('everyone gets their profile, then Home, My Learning and My Toolkits, then the website, and Log out last (no badges, requests or Listen & watch)', L[0] === 'My Profile' && L[1] === 'Home' && L[2] === 'My Learning' && L[3] === 'My Toolkits' && L.indexOf('Listen & watch') === -1 && L.indexOf('My Badges') === -1 && L.indexOf('Request tools') === -1 && L[L.length - 2] === 'Visit Product Advisory ↗' && L[L.length - 1] === 'Log out', L.join(' | '));
      t('the links go to the right pages', document.querySelector('#paAccountMenu a[href="/lms-dashboard"]') && document.querySelector('#paAccountMenu a[href="/profile"]') && document.querySelector('#paAccountMenu a[href="/my-learning"]') && !document.querySelector('#paAccountMenu a[href="/tool-requests#suggest"]') && document.querySelector('#paAccountMenu a[href="/my-tools"]:not([target])') && !document.querySelector('#paAccountMenu a[href="https://www.productadvisory.co/toolkits"]'));
      t('help, feedback and cookie settings are not in the menu (they are under Help and on My Profile)', L.indexOf('Send feedback') === -1 && L.indexOf('Cookie settings') === -1 && !$('paAccountCookies') && !/Your progress|Replay/.test($('paAccountMenu').textContent));
      const face = $('paAccountMenu').querySelector('.pa-acct-head .pa-face');
      t('the top of the menu has their picture: initials until a photo is set', !!face && /^[A-Z?]{1,2}$/.test(face.textContent) && face.getAttribute('aria-hidden') === 'true', face && face.textContent);
      const site = Array.prototype.slice.call(document.querySelectorAll('#paAccountMenu a')).filter(a => /^https:\/\/www\.productadvisory\.co/.test(a.href))[0];
      t('the website link opens in a new tab safely', site.target === '_blank' && /noopener/.test(site.rel));
      const heads = Array.prototype.slice.call(document.querySelectorAll('#paAccountMenu .pa-acct-label')).map(x => x.textContent);
      t('the menu is in labelled sections (Account, Learning), the website and Log out together at the bottom', heads[0] === 'Account' && heads[1] === 'Learning' && heads.indexOf('Help') === -1 && heads.indexOf('My Learning') === -1 && heads.indexOf('Product Advisory') === -1 &&
        $('paAccountLogout').previousElementSibling.previousElementSibling.className === 'pa-acct-rule', heads.join(' | '));
      const role = $('paAccountRole').textContent;
      if (scn === 'owner') t('the owner is badged Super admin', role === 'Super admin' && $('paAccountRole').classList.contains('is-super') && heads.indexOf('Manage') > -1, role);
      else if (scn === 'admin') t('a company admin is badged with their company', /^Company admin/.test(role) && heads.indexOf('My company') > -1, role);
      else t('everyone else is badged Learner', role === 'Learner' && heads.indexOf('My company') === -1, role);
      const owner = L.indexOf('Super Admin') > -1, reports = L.indexOf('Reports') > -1, company = L.indexOf('Company dashboard') > -1;
      if (scn === 'owner') t('the owner also gets Super Admin and Reports', owner && reports && document.querySelector('#paAccountMenu a[href="/owner"]') && document.querySelector('#paAccountMenu a[href="/reports"]'), L.join(' | '));
      else t('nobody else sees the owner links', !owner && !reports, L.join(' | '));
      if (scn === 'admin') t('a company admin gets Company dashboard', company && !!document.querySelector('#paAccountMenu a[href="/company"]'), L.join(' | '));
      else t('only an active company admin sees Company dashboard', !company, L.join(' | '));
      const studio = L.indexOf('Guide Studio') > -1;
      if (scn === 'owner' || scn === 'memberrole') t('the owner and Guide Admins get Guide Studio', studio && !!document.querySelector('#paAccountMenu a[href="/guide-studio"]'), L.join(' | '));
      else t('nobody else sees Guide Studio', !studio, L.join(' | '));
      const cg = L.indexOf('Company guides') > -1;
      if (scn === 'admin' || scn === 'memberrole') t('active company members get Company guides', cg && !!document.querySelector('#paAccountMenu a[href="/guides"]'), L.join(' | '));
      else if (scn === 'removedadmin' || scn === 'plain' || scn === 'owner' || scn === 'membernew') t('people outside a company, removed from one, or whose company has Guides off do not', !cg, L.join(' | '));
      const onProfile = /\/profile(\.html)?$/.test(location.pathname);   // the address tidies to /profile
      const marked = Array.prototype.slice.call(document.querySelectorAll('#paAccountMenu [aria-current]')).map(a => a.getAttribute('href'));
      t(onProfile ? 'on profile.html, "My Profile" is marked as the current page and nothing else' : 'on a page that is not in the menu, nothing is marked', onProfile ? marked.join() === '/profile' : marked.length === 0, marked.join());

      document.body.click();
      t('clicking elsewhere closes it', $('paAccountMenu').hidden && btn.getAttribute('aria-expanded') === 'false');
      btn.click(); key('Escape');
      t('Escape closes it and puts focus back on the button', $('paAccountMenu').hidden && document.activeElement === btn);
      btn.click(); btn.click();
      t('the button toggles it', $('paAccountMenu').hidden);
      t('only one menu exists even after the lookup finished', document.querySelectorAll('#paAccount').length === 1);

      btn.click();
      $('paAccountLogout').click(); await sleep(100);
      t('Log out signs the person out and the button disappears', !$('paAccount') && window.__fakeUser === null);
    }
  } catch (e) {
    out.push('FAIL [' + scn + '] test script crashed: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' / ') : e));
  }
  (window.__errs || []).forEach(e => out.push('PAGE-ERROR [' + scn + '] ' + e));
  const all = out.join(' || ');
  document.title = all;
  document.body.setAttribute('data-results', all);
})();
