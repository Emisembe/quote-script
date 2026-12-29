// Which fixture file answers which download address (shared by the tests and the screenshot script).
const keyOf = url => /sts_trtu_m/.test(url) ? 'tRETAIL' : /sts_setu_m/.test(url) ? 'tREST' : /sts_rb_q/.test(url) ? 'tBIZ' : /fao\.org/.test(url) ? 'tFAO' : /reporter=DE&sinceTimePeriod=\d+&product=67/.test(url) ? 'eHAIR' : /migr_pop1ctz\?geo=DE&sex=F/.test(url) ? 'eWOMEN' : /prc_hicp_aind/.test(url) ? 'ePRICE' : /nama_10_co3_p3/.test(url) ? 'eSPEND' : /demo_gind/.test(url) ? 'ePOP' : /sbs_ovw_act/.test(url) ? 'eSBS'
  : /educ_uoe_mobs02/.test(url) ? 'eSTUD' : /migr_asyappctza/.test(url) ? 'eASYL' : /migr_acq/.test(url) ? 'eNATUR'
    : /migr_pop1ctz/.test(url) ? 'pop' : /cens_21/.test(url) ? 'census' : /prc_hicp/.test(url) ? 'food'
      : /comext/.test(url) ? (/reporter=DE&/.test(url) ? 'impDE' : /EXT_EU27_2020/.test(url) ? 'impEXT' : 'impEU')
        : /PA\.NUS\.FCRF/.test(url) ? 'FX' : /BX\.TRF/.test(url) ? 'REMIT' : /COST\.IB/.test(url) ? 'COST_IN' : /COST\.OB/.test(url) ? 'COST_DE' : /datamapper/.test(url) ? 'INFL' : '?';
module.exports = { keyOf };
