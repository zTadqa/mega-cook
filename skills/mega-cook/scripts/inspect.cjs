'use strict';
// Preserve the original layout contract for applications that call inspect(page).
// New options opt in to the extended audit. Explicit lint:false always wins.
const audit=require('./audit.cjs');
module.exports=(page,options={})=>audit(page,{
  lint:!!(options.focus||options.evidence), ...options
});
module.exports.lib=audit.lib;
