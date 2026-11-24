#![cfg_attr(target_arch = "wasm32", no_std)]

#[cfg(target_arch = "wasm32")]
use core::panic::PanicInfo;
use core::slice;

const INPUT_CAPACITY: usize = 64;
const RESULT_CAPACITY: usize = 52;
const PERIODS: usize = 7;
const RESULT_SLOTS: usize = 20;
const SCALES: [u128; 5] = [1, 10, 100, 1_000, 10_000];

static mut INPUT: [u8; INPUT_CAPACITY] = [0; INPUT_CAPACITY];
static mut INPUT2: [u8; INPUT_CAPACITY] = [0; INPUT_CAPACITY];
static mut RESULTS: [[u8; RESULT_CAPACITY]; RESULT_SLOTS] = [[0; RESULT_CAPACITY]; RESULT_SLOTS];
static mut LENGTHS: [u32; RESULT_SLOTS] = [0; RESULT_SLOTS];
// [total_annual, effective_hourly, monthly] for Offer A (0) and Offer B (1)
static mut OFFER_TOTALS: [[u128; 3]; 2] = [[0; 3]; 2];

#[cfg(target_arch = "wasm32")]
#[panic_handler]
fn panic(_: &PanicInfo<'_>) -> ! {
    core::arch::wasm32::unreachable()
}

#[no_mangle]
pub extern "C" fn input_ptr() -> u32 {
    (&raw mut INPUT).cast::<u8>() as u32
}

#[no_mangle]
pub extern "C" fn input2_ptr() -> u32 {
    (&raw mut INPUT2).cast::<u8>() as u32
}

#[no_mangle]
pub extern "C" fn input_capacity() -> u32 {
    INPUT_CAPACITY as u32
}

#[no_mangle]
pub extern "C" fn result_ptr(slot: u32) -> u32 {
    if slot as usize >= RESULT_SLOTS {
        return 0;
    }
    (&raw const RESULTS)
        .cast::<u8>()
        .wrapping_add(slot as usize * RESULT_CAPACITY) as u32
}

#[no_mangle]
pub extern "C" fn result_len(slot: u32) -> u32 {
    let lengths = unsafe { &*(&raw const LENGTHS) };
    lengths.get(slot as usize).copied().unwrap_or(0)
}

#[no_mangle]
pub extern "C" fn convert(
    len: u32,
    source: u32,
    minor_units: u32,
    hours_per_week_hundredths: u32,
    weeks_per_year: u32,
) -> i32 {
    calculate(
        len,
        source,
        minor_units as usize,
        minor_units as usize,
        hours_per_week_hundredths,
        weeks_per_year,
    )
}

#[no_mangle]
pub extern "C" fn rebase_currency(
    len: u32,
    source: u32,
    from_minor_units: u32,
    to_minor_units: u32,
    hours_per_week_hundredths: u32,
    weeks_per_year: u32,
) -> i32 {
    calculate(
        len,
        source,
        from_minor_units as usize,
        to_minor_units as usize,
        hours_per_week_hundredths,
        weeks_per_year,
    )
}

#[no_mangle]
pub extern "C" fn convert_adjusted(
    len: u32,
    source: u32,
    minor_units: u32,
    hours_per_week_hundredths: u32,
    weeks_per_year: u32,
    days_off: u32,
) -> i32 {
    let lengths = unsafe { &mut *(&raw mut LENGTHS) };
    lengths.fill(0);

    if !(1..=16_800).contains(&hours_per_week_hundredths) || !(1..=52).contains(&weeks_per_year) {
        return -1;
    }
    let total_days = u128::from(weeks_per_year) * 5;
    let off = u128::from(days_off);
    if off >= total_days {
        return -1;
    }
    let worked_days = total_days - off;

    let weeks = u128::from(weeks_per_year);
    let base_rates = [
        u128::from(hours_per_week_hundredths) * total_days,
        6_000,
        500,
        weeks * 250,
        weeks * 500,
        weeks * 2_500,
        12_000,
    ];
    let (Some(&source_rate), Some(&scale)) = (
        base_rates.get(source as usize),
        SCALES.get(minor_units as usize),
    ) else {
        return -1;
    };
    let Some(amount) = read_input_slot(false, len, minor_units as usize, scale) else {
        return -1;
    };
    let Some(amount) = amount else {
        return 0;
    };

    let worked_hourly_divisor = u128::from(hours_per_week_hundredths) * worked_days;
    let mut converted = [0u128; PERIODS];

    let Some(eff_hourly) = mul_div_rounded(amount, source_rate, worked_hourly_divisor) else {
        return -1;
    };
    converted[0] = eff_hourly;

    for period in 1..PERIODS {
        let Some(val) = mul_div_rounded(
            amount,
            source_rate * worked_days,
            base_rates[period] * total_days,
        ) else {
            return -1;
        };
        converted[period] = val;
    }

    write_results(&converted, minor_units as usize, scale, 0);
    1
}

/// Pay raise calculator:
/// Slots 0..6:  before [hourly, daily, weekly, biweekly, monthly, yearly]
/// Slots 6..12: after  [hourly, daily, weekly, biweekly, monthly, yearly]
/// Slots 12..18: delta [hourly, daily, weekly, biweekly, monthly, yearly]
/// Slot 18: percent increase (2 decimals, e.g. "5.00")
#[no_mangle]
pub extern "C" fn calc_raise(
    len: u32,
    flat_len: u32,
    source: u32,
    minor_units: u32,
    hours_per_week_hundredths: u32,
    weeks_per_year: u32,
    raise_mode: u32,
    raise_bp: u32,
) -> i32 {
    let lengths = unsafe { &mut *(&raw mut LENGTHS) };
    lengths.fill(0);

    if !(1..=16_800).contains(&hours_per_week_hundredths) || !(1..=52).contains(&weeks_per_year) {
        return -1;
    }
    let Some(&scale) = SCALES.get(minor_units as usize) else {
        return -1;
    };
    let weeks = u128::from(weeks_per_year);
    let source_rates = [
        u128::from(hours_per_week_hundredths) * weeks, // 0: hourly
        1_200,                                         // 1: monthly
        100,                                           // 2: yearly
    ];
    let Some(&src_rate) = source_rates.get(source as usize) else {
        return -1;
    };
    let Some(base_opt) = read_input_slot(false, len, minor_units as usize, scale) else {
        return -1;
    };
    let before_src = base_opt.unwrap_or(0);
    let Some(before_annual) = mul_div_rounded(before_src, src_rate, 100) else {
        return -1;
    };

    let after_annual = if raise_mode == 0 {
        let Some(val) = mul_div_rounded(before_annual, 10_000 + u128::from(raise_bp), 10_000) else {
            return -1;
        };
        val
    } else {
        let Some(flat_opt) = read_input_slot(true, flat_len, minor_units as usize, scale) else {
            return -1;
        };
        let flat_src = flat_opt.unwrap_or(0);
        let Some(flat_annual) = mul_div_rounded(flat_src, src_rate, 100) else {
            return -1;
        };
        let Some(sum) = before_annual.checked_add(flat_annual) else {
            return -1;
        };
        sum
    };

    // Output order: [hourly, daily, weekly, biweekly, monthly, yearly]
    let out_rates = [
        u128::from(hours_per_week_hundredths) * weeks,
        weeks * 500,
        weeks * 100,
        weeks * 50,
        1_200,
        100,
    ];

    let mut before_arr = [0u128; 6];
    let mut after_arr = [0u128; 6];
    let mut delta_arr = [0u128; 6];
    for i in 0..6 {
        let Some(b) = mul_div_rounded(before_annual, 100, out_rates[i]) else {
            return -1;
        };
        let Some(a) = mul_div_rounded(after_annual, 100, out_rates[i]) else {
            return -1;
        };
        before_arr[i] = b;
        after_arr[i] = a;
        delta_arr[i] = a.saturating_sub(b);
    }

    let pct_bp = if before_annual > 0 {
        let diff = after_annual.saturating_sub(before_annual);
        mul_div_rounded(diff, 10_000, before_annual).unwrap_or(0)
    } else {
        0
    };

    write_results(&before_arr, minor_units as usize, scale, 0);
    write_results(&after_arr, minor_units as usize, scale, 6);
    write_results(&delta_arr, minor_units as usize, scale, 12);
    write_single(18, pct_bp, 2, 100);
    1
}

/// Overtime pay calculator:
/// Slots 0..8: [ot_rate, reg_weekly, ot_weekly, weekly_total, biweekly, monthly, yearly, blended_hourly]
#[no_mangle]
pub extern "C" fn calc_overtime(
    len: u32,
    minor_units: u32,
    reg_hrs100: u32,
    ot_hrs100: u32,
    ot_mult100: u32,
    dt_hrs100: u32,
    weeks_per_year: u32,
) -> i32 {
    let lengths = unsafe { &mut *(&raw mut LENGTHS) };
    lengths.fill(0);

    if !(1..=52).contains(&weeks_per_year) || ot_mult100 < 100 || ot_mult100 > 1_000 {
        return -1;
    }
    let Some(&scale) = SCALES.get(minor_units as usize) else {
        return -1;
    };
    let Some(rate_opt) = read_input_slot(false, len, minor_units as usize, scale) else {
        return -1;
    };
    let rate = rate_opt.unwrap_or(0);

    let Some(ot_rate) = mul_div_rounded(rate, u128::from(ot_mult100), 100) else {
        return -1;
    };
    let Some(reg_weekly) = mul_div_rounded(rate, u128::from(reg_hrs100), 100) else {
        return -1;
    };
    let Some(ot_part) = mul_div_rounded(
        rate,
        u128::from(ot_hrs100) * u128::from(ot_mult100),
        10_000,
    ) else {
        return -1;
    };
    let Some(dt_part) = mul_div_rounded(rate, u128::from(dt_hrs100) * 2, 100) else {
        return -1;
    };
    let Some(ot_weekly) = ot_part.checked_add(dt_part) else {
        return -1;
    };
    let Some(weekly_total) = reg_weekly.checked_add(ot_weekly) else {
        return -1;
    };
    let Some(biweekly) = weekly_total.checked_mul(2) else {
        return -1;
    };
    let Some(yearly) = weekly_total.checked_mul(u128::from(weeks_per_year)) else {
        return -1;
    };
    let monthly = divide_rounded(yearly, 12);
    let total_hrs100 = u128::from(reg_hrs100) + u128::from(ot_hrs100) + u128::from(dt_hrs100);
    let blended = if total_hrs100 > 0 {
        mul_div_rounded(weekly_total, 100, total_hrs100).unwrap_or(0)
    } else {
        0
    };

    let out = [
        ot_rate,
        reg_weekly,
        ot_weekly,
        weekly_total,
        biweekly,
        monthly,
        yearly,
        blended,
    ];
    write_results(&out, minor_units as usize, scale, 0);
    1
}

/// Freelance rate calculator:
/// Slots 0..6: [hourly_rate, day_rate, week_rev, month_rev, annual_rev, w2_hourly]
/// Slot 6: contractor multiplier (2 decimals, e.g. "1.81")
/// Slot 7: billable hours per year (0 decimals, e.g. "1,410")
#[no_mangle]
pub extern "C" fn calc_freelance(
    len: u32,
    exp_len: u32,
    minor_units: u32,
    se_tax_bp: u32,
    weeks_off: u32,
    hours100: u32,
    util_pct: u32,
) -> i32 {
    let lengths = unsafe { &mut *(&raw mut LENGTHS) };
    lengths.fill(0);

    if weeks_off >= 52 || !(1..=16_800).contains(&hours100) || !(1..=100).contains(&util_pct) || se_tax_bp > 10_000 {
        return -1;
    }
    let Some(&scale) = SCALES.get(minor_units as usize) else {
        return -1;
    };
    let Some(target_opt) = read_input_slot(false, len, minor_units as usize, scale) else {
        return -1;
    };
    let Some(exp_opt) = read_input_slot(true, exp_len, minor_units as usize, scale) else {
        return -1;
    };
    let target = target_opt.unwrap_or(0);
    let expenses = exp_opt.unwrap_or(0);

    let working_weeks = u128::from(52 - weeks_off);
    let billable_x10000 = working_weeks * u128::from(hours100) * u128::from(util_pct);
    if billable_x10000 == 0 {
        return -1;
    }

    let Some(taxed_target) = mul_div_rounded(target, 10_000 + u128::from(se_tax_bp), 10_000) else {
        return -1;
    };
    let Some(annual_rev) = taxed_target.checked_add(expenses) else {
        return -1;
    };
    let Some(hourly_rate) = mul_div_rounded(annual_rev, 10_000, billable_x10000) else {
        return -1;
    };
    let Some(day_rate) = hourly_rate.checked_mul(8) else {
        return -1;
    };
    let week_rev = divide_rounded(annual_rev, working_weeks);
    let month_rev = divide_rounded(annual_rev, 12);
    let Some(w2_hourly) = mul_div_rounded(target, 100, u128::from(hours100) * 52) else {
        return -1;
    };
    let mult100 = if w2_hourly > 0 {
        mul_div_rounded(hourly_rate, 100, w2_hourly).unwrap_or(0)
    } else {
        0
    };
    let billable_hrs = divide_rounded(billable_x10000, 10_000);

    let money = [hourly_rate, day_rate, week_rev, month_rev, annual_rev, w2_hourly];
    write_results(&money, minor_units as usize, scale, 0);
    write_single(6, mult100, 2, 100);
    write_single(7, billable_hrs, 0, 1);
    1
}

/// Job offer calculator (call with slot 0 for Offer A, slot 1 for Offer B):
/// Slots 0..5: [total_annual, monthly, biweekly, nominal_hourly, effective_hourly]
/// Slot 5: actual worked hours per year (0 decimals)
#[no_mangle]
pub extern "C" fn calc_offer(
    slot: u32,
    len: u32,
    bonus_len: u32,
    source: u32,
    minor_units: u32,
    hours100: u32,
    weeks_per_year: u32,
    days_off: u32,
) -> i32 {
    let lengths = unsafe { &mut *(&raw mut LENGTHS) };
    lengths.fill(0);

    if slot > 1 || !(1..=16_800).contains(&hours100) || !(1..=52).contains(&weeks_per_year) {
        return -1;
    }
    let total_days = u128::from(weeks_per_year) * 5;
    let off = u128::from(days_off);
    if off >= total_days {
        return -1;
    }
    let worked_days = total_days - off;

    let Some(&scale) = SCALES.get(minor_units as usize) else {
        return -1;
    };
    let weeks = u128::from(weeks_per_year);
    let source_rates = [u128::from(hours100) * weeks, 1_200, 100];
    let Some(&src_rate) = source_rates.get(source as usize) else {
        return -1;
    };
    let Some(base_opt) = read_input_slot(false, len, minor_units as usize, scale) else {
        return -1;
    };
    let Some(bonus_opt) = read_input_slot(true, bonus_len, minor_units as usize, scale) else {
        return -1;
    };
    let base_src = base_opt.unwrap_or(0);
    let bonus_annual = bonus_opt.unwrap_or(0);

    let Some(base_annual) = mul_div_rounded(base_src, src_rate, 100) else {
        return -1;
    };
    let Some(total_annual) = base_annual.checked_add(bonus_annual) else {
        return -1;
    };
    let monthly = divide_rounded(total_annual, 12);
    let Some(biweekly) = mul_div_rounded(total_annual, 2, weeks) else {
        return -1;
    };
    let Some(nominal_hourly) = mul_div_rounded(total_annual, 100, u128::from(hours100) * weeks) else {
        return -1;
    };
    let Some(effective_hourly) = mul_div_rounded(total_annual, 500, u128::from(hours100) * worked_days) else {
        return -1;
    };
    let worked_hours = divide_rounded(u128::from(hours100) * worked_days, 500);

    let totals = unsafe { &mut *(&raw mut OFFER_TOTALS) };
    totals[slot as usize] = [total_annual, effective_hourly, monthly];

    let money = [total_annual, monthly, biweekly, nominal_hourly, effective_hourly];
    write_results(&money, minor_units as usize, scale, 0);
    write_single(5, worked_hours, 0, 1);
    1
}

/// Compare Offer A (slot 0) vs Offer B (slot 1):
/// Slots 0..3: [|B_annual - A_annual|, |B_eff_hourly - A_eff_hourly|, |B_monthly - A_monthly|]
/// Returns bit-packed comparison: low 2 bits = annual (0=tie, 1=B>A, 2=A>B), bits 2..4 = effective hourly (0=tie, 1=B>A, 2=A>B)
#[no_mangle]
pub extern "C" fn diff_offers(minor_units: u32) -> i32 {
    let lengths = unsafe { &mut *(&raw mut LENGTHS) };
    lengths.fill(0);

    let Some(&scale) = SCALES.get(minor_units as usize) else {
        return -1;
    };
    let totals = unsafe { &*(&raw const OFFER_TOTALS) };
    let a = totals[0];
    let b = totals[1];

    let annual_diff = a[0].abs_diff(b[0]);
    let eff_diff = a[1].abs_diff(b[1]);
    let monthly_diff = a[2].abs_diff(b[2]);

    write_results(&[annual_diff, eff_diff, monthly_diff], minor_units as usize, scale, 0);

    let cmp_annual = if b[0] > a[0] { 1 } else if a[0] > b[0] { 2 } else { 0 };
    let cmp_eff = if b[1] > a[1] { 1 } else if a[1] > b[1] { 2 } else { 0 };
    cmp_annual | (cmp_eff << 2)
}

/// Progressive tax & take-home estimator:
/// `regime`:
///   0 = Custom flat effective rate (`extra_bp` = total tax % in basis points, e.g. 2500 = 25.00%)
///   1 = United States (tax year 2026, Rev. Proc. 2025-32: Single standard deduction $16,100 + 7 brackets + FICA SS 6.2% up to $184,500 + Medicare 1.45%/2.35% + `extra_bp` state/local % of gross)
///   2 = United Kingdom (2026/27 Personal Allowance £12,570 w/ £100k taper + 20%/40%/45% + Class 1 NI 8%/2% + `extra_bp` % of gross)
///   3 = Canada (2026, CRA T4127: 5 brackets 14%..33%, basic personal amount C$16,452 phasing to C$14,829, CPP/EI and employment credits at 14%, CPP + CPP2 + EI + `extra_bp` provincial % of taxable income)
///   4 = Australia (Resident 2026-27 brackets A$18,200 / 15% / 30% / 37% / 45% + 2% Medicare levy with low-income shade-in from A$28,011 + `extra_bp` % of gross)
///   5 = Eurozone / Germany benchmark (Basic allowance €12,096 + progressive 14%..45% + ~20% social insurance capped + `extra_bp` church tax as % of income tax)
///   6 = India (New Regime FY 2026-27 ₹75,000 std deduction + 0..30% slabs + 87A rebate up to ₹12L taxable with marginal relief + 4% cess + `extra_bp` % of gross)
///   7 = Japan (Employment deduction + basic ¥480k + 5%..45% national + 10% resident + ~14.5% social insurance + `extra_bp` % of gross)
///   8 = United States, tax year 2027 (Rev. Proc. 2026-35: Single standard deduction $16,600 + 7 brackets + FICA SS 6.2% up to $192,300 + Medicare 1.45%/2.35% + `extra_bp` state/local % of gross)
///
/// Returns -1 for amounts too large to tax without overflow (above u128::MAX / 1,000,000 minor units).
///
/// Input slot 1 (`INPUT`): gross pay in `source` period (0=hourly, 1=monthly, 2=yearly)
/// Output slots:
///   0: Net hourly
///   1: Net monthly
///   2: Net yearly
///   3: Net bi-weekly
///   4: Annual income + state/local tax
///   5: Annual social insurance / FICA / NI / Medicare
///   6: Total annual tax & deductions
///   7: Effective total tax rate (2 decimals, e.g. "24.15")
///   8: Marginal tax rate (2 decimals, e.g. "31.65")
#[no_mangle]
pub extern "C" fn calc_tax(
    len: u32,
    source: u32,
    minor_units: u32,
    hours100: u32,
    weeks_per_year: u32,
    regime: u32,
    extra_bp: u32,
) -> i32 {
    let lengths = unsafe { &mut *(&raw mut LENGTHS) };
    lengths.fill(0);

    if !(1..=16_800).contains(&hours100) || !(1..=52).contains(&weeks_per_year) || extra_bp > 8_000 {
        return -1;
    }
    let Some(&scale) = SCALES.get(minor_units as usize) else {
        return -1;
    };
    let weeks = u128::from(weeks_per_year);
    let source_rates = [u128::from(hours100) * weeks, 1_200, 100];
    let Some(&src_rate) = source_rates.get(source as usize) else {
        return -1;
    };
    let Some(parsed) = read_input_slot(false, len, minor_units as usize, scale) else {
        return -1;
    };
    let Some(base_src) = parsed else {
        return 0;
    };
    let Some(gross_annual) = mul_div_rounded(base_src, src_rate, 100) else {
        return -1;
    };

    // The bracket math below multiplies amounts by basis-point rates without
    // per-operation checks; this bound keeps every intermediate inside u128.
    if gross_annual > u128::MAX / 1_000_000 {
        return -1;
    }

    let (income_tax, social_tax, marginal_bp) = compute_regime_tax(gross_annual, scale, regime, u128::from(extra_bp));
    let total_tax = income_tax.saturating_add(social_tax).min(gross_annual);
    let net_annual = gross_annual.saturating_sub(total_tax);
    let net_monthly = divide_rounded(net_annual, 12);
    let net_biweekly = mul_div_rounded(net_annual, 2, weeks).unwrap_or(0);
    let net_hourly = mul_div_rounded(net_annual, 100, u128::from(hours100) * weeks).unwrap_or(0);

    let eff_bp = if gross_annual > 0 {
        mul_div_rounded(total_tax, 10_000, gross_annual).unwrap_or(0)
    } else {
        0
    };

    let money = [
        net_hourly,
        net_monthly,
        net_annual,
        net_biweekly,
        income_tax,
        social_tax,
        total_tax,
    ];
    write_results(&money, minor_units as usize, scale, 0);
    write_single(7, eff_bp, 2, 100);
    // India's 87A marginal-relief band is a genuine 104% marginal rate, so the cap sits above 100%.
    write_single(8, marginal_bp.min(20_000), 2, 100);
    1
}

fn bracket_tax(taxable: u128, scale: u128, brackets: &[(u128, u128)]) -> (u128, u128) {
    let mut tax = 0u128;
    let mut prev = 0u128;
    let mut marginal = brackets[0].1;
    for &(cap_whole, rate_bp) in brackets {
        let cap = if cap_whole == u128::MAX {
            u128::MAX
        } else {
            cap_whole.saturating_mul(scale)
        };
        if taxable > prev {
            let slice = taxable.min(cap) - prev;
            tax += divide_rounded(slice * rate_bp, 10_000);
            marginal = rate_bp;
        }
        if taxable <= cap {
            break;
        }
        prev = cap;
    }
    (tax, marginal)
}

const US_BRACKETS_2026: [(u128, u128); 7] = [
    (12_400, 1_000),
    (50_400, 1_200),
    (105_700, 2_200),
    (201_775, 2_400),
    (256_225, 3_200),
    (640_600, 3_500),
    (u128::MAX, 3_700),
];

const US_BRACKETS_2027: [(u128, u128); 7] = [
    (12_800, 1_000),
    (52_025, 1_200),
    (109_125, 2_200),
    (208_325, 2_400),
    (264_550, 3_200),
    (661_375, 3_500),
    (u128::MAX, 3_700),
];

/// US federal income tax (single, standard deduction) + FICA for one tax year.
fn us_tax(
    gross: u128,
    scale: u128,
    extra_on_gross: u128,
    extra_bp: u128,
    std_whole: u128,
    brackets: &[(u128, u128)],
    ss_cap_whole: u128,
) -> (u128, u128, u128) {
    let std_ded = std_whole * scale;
    let taxable = gross.saturating_sub(std_ded);
    let (fed, mut marg) = bracket_tax(taxable, scale, brackets);
    if gross <= std_ded {
        marg = 0;
    }
    let ss_cap = ss_cap_whole * scale;
    let ss = divide_rounded(gross.min(ss_cap) * 620, 10_000);
    let med_base = divide_rounded(gross * 145, 10_000);
    let med_add = divide_rounded(gross.saturating_sub(200_000 * scale) * 90, 10_000);
    let fica_marg = if gross < ss_cap { 765 } else if gross >= 200_000 * scale { 235 } else { 145 };
    (fed + extra_on_gross, ss + med_base + med_add, marg + extra_bp + fica_marg)
}

fn compute_regime_tax(gross: u128, scale: u128, regime: u32, extra_bp: u128) -> (u128, u128, u128) {
    // For every schedule except Canada (provincial % of taxable income) and the
    // Eurozone benchmark (church tax as % of income tax), `extra_bp` is a flat
    // percentage of gross pay added to the income-tax figure.
    let extra_on_gross = divide_rounded(gross * extra_bp, 10_000);
    match regime {
        // 1: US Federal Single + FICA + optional state/local % (extra_bp), tax year 2026
        1 => us_tax(gross, scale, extra_on_gross, extra_bp, 16_100, &US_BRACKETS_2026, 184_500),
        // 8: the same for tax year 2027 (Rev. Proc. 2026-35; SSA wage base $192,300)
        8 => us_tax(gross, scale, extra_on_gross, extra_bp, 16_600, &US_BRACKETS_2027, 192_300),
        // 2: UK PAYE + Class 1 Employee NI
        2 => {
            let taper = gross.saturating_sub(100_000 * scale) / 2;
            let allowance = (12_570 * scale).saturating_sub(taper);
            let taxable = gross.saturating_sub(allowance);
            let uk_brackets = [
                (37_700, 2_000),
                (125_140, 4_000),
                (u128::MAX, 4_500),
            ];
            let (it, mut marg) = bracket_tax(taxable, scale, &uk_brackets);
            if gross <= allowance {
                marg = 0;
            } else if gross > 100_000 * scale && gross <= 125_140 * scale {
                marg = 6_000; // 60% effective band due to personal allowance taper
            }
            let ni_low = 12_570 * scale;
            let ni_high = 50_270 * scale;
            let ni_main = divide_rounded(gross.min(ni_high).saturating_sub(ni_low) * 800, 10_000);
            let ni_upper = divide_rounded(gross.saturating_sub(ni_high) * 200, 10_000);
            let ni_marg = if gross <= ni_low { 0 } else if gross <= ni_high { 800 } else { 200 };
            (it + extra_on_gross, ni_main + ni_upper, marg + ni_marg + extra_bp)
        }
        // 3: Canada Federal (CRA T4127, 2026) + CPP/CPP2/EI + provincial % (extra_bp)
        3 => {
            let exemption = 3_500 * scale;
            let ympe = 74_600 * scale;
            let yampe = 85_000 * scale;
            let ei_max = 68_900 * scale;
            let pensionable = gross.min(ympe).saturating_sub(exemption);
            let cpp_base = divide_rounded(pensionable * 495, 10_000);
            let cpp_enhanced = divide_rounded(pensionable * 100, 10_000);
            let cpp2 = divide_rounded(gross.min(yampe).saturating_sub(ympe) * 400, 10_000);
            let ei = divide_rounded(gross.min(ei_max) * 163, 10_000);

            // Enhanced CPP and CPP2 are deductions; base CPP and EI earn a 14% credit.
            let taxable = gross.saturating_sub(cpp_enhanced + cpp2);
            let ca_brackets = [
                (58_523, 1_400),
                (117_045, 2_050),
                (181_440, 2_600),
                (258_482, 2_900),
                (u128::MAX, 3_300),
            ];
            let (before_credits, mut marg) = bracket_tax(taxable, scale, &ca_brackets);

            // The basic personal amount is a credit at the lowest rate, not a deduction,
            // and shrinks from $16,452 to $14,829 across the 29% bracket.
            let bpa_max = 16_452 * scale;
            let bpa_min = 14_829 * scale;
            let phase_start = 181_440 * scale;
            let phase_end = 258_482 * scale;
            let bpa = if taxable <= phase_start {
                bpa_max
            } else if taxable >= phase_end {
                bpa_min
            } else {
                bpa_max - divide_rounded((taxable - phase_start) * (bpa_max - bpa_min), phase_end - phase_start)
            };
            let employment_amount = taxable.min(1_501 * scale);
            let credits = divide_rounded((bpa + cpp_base + ei + employment_amount) * 1_400, 10_000);
            let fed = before_credits.saturating_sub(credits);
            if fed == 0 {
                marg = 0;
            }

            let prov = divide_rounded(taxable * extra_bp, 10_000);
            let mut soc_marg = 0;
            if gross < ei_max {
                soc_marg += 163;
            }
            if gross > exemption && gross < ympe {
                soc_marg += 595;
            } else if gross >= ympe && gross < yampe {
                soc_marg += 400;
            }
            (fed + prov, cpp_base + cpp_enhanced + cpp2 + ei, marg + extra_bp + soc_marg)
        }
        // 4: Australia Resident 2026-27 + 2% Medicare Levy (low-income shade-in)
        4 => {
            let au_brackets = [
                (18_200, 0),
                (45_000, 1_500),
                (135_000, 3_000),
                (190_000, 3_700),
                (u128::MAX, 4_500),
            ];
            let (it, marg) = bracket_tax(gross, scale, &au_brackets);
            // No levy up to the lower threshold, then 10% of the excess until that
            // reaches the full 2% (at the A$35,013 upper threshold).
            let levy_floor = 28_011 * scale;
            let full_levy = divide_rounded(gross * 200, 10_000);
            let shade_in = divide_rounded(gross.saturating_sub(levy_floor) * 1_000, 10_000);
            let (med, med_marg) = if gross <= levy_floor {
                (0, 0)
            } else if shade_in < full_levy {
                (shade_in, 1_000)
            } else {
                (full_levy, 200)
            };
            (it + extra_on_gross, med, marg + med_marg + extra_bp)
        }
        // 5: Eurozone / Germany benchmark (progressive income tax + capped ~20% social insurance)
        5 => {
            let soc_cap = 96_600 * scale;
            let social = divide_rounded(gross.min(soc_cap) * 2_000, 10_000);
            let taxable = gross.saturating_sub(social).saturating_sub(12_096 * scale);
            let eu_brackets = [
                (18_000, 1_800),
                (56_000, 3_000),
                (265_000, 4_200),
                (u128::MAX, 4_500),
            ];
            let (it, mut marg) = bracket_tax(taxable, scale, &eu_brackets);
            if taxable == 0 {
                marg = 0;
            }
            let extra = divide_rounded(it * extra_bp, 10_000);
            let extra_marg = divide_rounded(marg * extra_bp, 10_000);
            let soc_marg = if gross < soc_cap { 2_000 } else { 0 };
            (it + extra, social, marg + extra_marg + soc_marg)
        }
        // 6: India New Tax Regime FY 2026-27 (₹75k std deduction + slabs + 87A rebate + 4% cess)
        6 => {
            let taxable = gross.saturating_sub(75_000 * scale);
            let rebate_limit = 1_200_000 * scale;
            if taxable <= rebate_limit {
                return (extra_on_gross, 0, extra_bp);
            }
            let in_brackets = [
                (400_000, 0),
                (800_000, 500),
                (1_200_000, 1_000),
                (1_600_000, 1_500),
                (2_000_000, 2_000),
                (2_400_000, 2_500),
                (u128::MAX, 3_000),
            ];
            let (slab_tax, slab_marg) = bracket_tax(taxable, scale, &in_brackets);
            // Marginal relief: just above the rebate limit, tax cannot exceed the
            // income earned over that limit.
            let excess = taxable - rebate_limit;
            let (base_tax, marg) = if excess < slab_tax {
                (excess, 10_000)
            } else {
                (slab_tax, slab_marg)
            };
            let with_cess = divide_rounded(base_tax * 10_400, 10_000);
            let marg_cess = divide_rounded(marg * 10_400, 10_000);
            (with_cess + extra_on_gross, 0, marg_cess + extra_bp)
        }
        // 7: Japan (Social insurance ~14.5% + employment deduction + national & 10% resident tax)
        7 => {
            let social = divide_rounded(gross.min(16_000_000 * scale) * 1_450, 10_000);
            let emp_ded = (divide_rounded(gross * 2_000, 10_000) + 440_000 * scale).min(1_950_000 * scale);
            let taxable = gross.saturating_sub(social).saturating_sub(emp_ded).saturating_sub(480_000 * scale);
            let jp_brackets = [
                (1_950_000, 1_500),
                (3_300_000, 2_000),
                (6_950_000, 3_000),
                (9_000_000, 3_300),
                (18_000_000, 4_300),
                (40_000_000, 5_000),
                (u128::MAX, 5_500),
            ];
            let (it, mut marg) = bracket_tax(taxable, scale, &jp_brackets);
            if taxable == 0 {
                marg = 0;
            }
            (it + extra_on_gross, social, marg + 1_450 + extra_bp)
        }
        // 0 or fallback: Custom flat effective rate (extra_bp)
        _ => (extra_on_gross, 0, extra_bp),
    }
}

fn calculate(
    len: u32,
    source: u32,
    from_minor_units: usize,
    to_minor_units: usize,
    hours_per_week_hundredths: u32,
    weeks_per_year: u32,
) -> i32 {
    let lengths = unsafe { &mut *(&raw mut LENGTHS) };
    lengths.fill(0);

    if !(1..=16_800).contains(&hours_per_week_hundredths) || !(1..=52).contains(&weeks_per_year) {
        return -1;
    }
    let weeks = u128::from(weeks_per_year);
    let rates = [
        u128::from(hours_per_week_hundredths) * weeks,
        1_200,
        100,
        weeks * 50,
        weeks * 100,
        weeks * 500,
        2_400,
    ];
    let (Some(&rate), Some(&from_scale), Some(&to_scale)) = (
        rates.get(source as usize),
        SCALES.get(from_minor_units),
        SCALES.get(to_minor_units),
    ) else {
        return -1;
    };
    let Some(parsed) = read_input_slot(false, len, from_minor_units, from_scale) else {
        return -1;
    };
    let Some(raw_amount) = parsed else {
        return 0;
    };
    let Some(amount) = rescale(raw_amount, from_scale, to_scale) else {
        return -1;
    };

    let mut converted = [0; PERIODS];
    for (period, divisor) in rates.into_iter().enumerate() {
        let Some(value) = mul_div_rounded(amount, rate, divisor) else {
            return -1;
        };
        converted[period] = value;
    }

    write_results(&converted, to_minor_units, to_scale, 0);
    1
}

fn read_input_slot(second: bool, len: u32, precision: usize, scale: u128) -> Option<Option<u128>> {
    if len as usize > INPUT_CAPACITY {
        return None;
    }
    let ptr = if second {
        (&raw const INPUT2).cast::<u8>()
    } else {
        (&raw const INPUT).cast::<u8>()
    };
    let text = unsafe { slice::from_raw_parts(ptr, len as usize) };
    if text.is_empty() {
        return Some(None);
    }
    if text == b"." {
        return if precision == 0 { None } else { Some(None) };
    }
    read_amount(text, precision, scale).map(Some)
}

fn mul_div_rounded(amount: u128, multiplier: u128, divisor: u128) -> Option<u128> {
    let remainder = divide_rounded((amount % divisor).checked_mul(multiplier)?, divisor);
    (amount / divisor)
        .checked_mul(multiplier)?
        .checked_add(remainder)
}

fn write_results(values: &[u128], precision: usize, scale: u128, offset: usize) {
    let results = unsafe { &mut *(&raw mut RESULTS) };
    let lengths = unsafe { &mut *(&raw mut LENGTHS) };
    for (i, &val) in values.iter().enumerate() {
        lengths[offset + i] = format_amount(val, precision, scale, &mut results[offset + i]) as u32;
    }
}

fn write_single(slot: usize, val: u128, precision: usize, scale: u128) {
    let results = unsafe { &mut *(&raw mut RESULTS) };
    let lengths = unsafe { &mut *(&raw mut LENGTHS) };
    lengths[slot] = format_amount(val, precision, scale, &mut results[slot]) as u32;
}

fn divide_rounded(amount: u128, divisor: u128) -> u128 {
    amount / divisor + u128::from(amount % divisor * 2 >= divisor)
}

fn rescale(amount: u128, from: u128, to: u128) -> Option<u128> {
    if from > to {
        Some(divide_rounded(amount, from / to))
    } else {
        amount.checked_mul(to / from)
    }
}

fn read_amount(text: &[u8], precision: usize, scale: u128) -> Option<u128> {
    let mut parts = text.splitn(2, |&byte| byte == b'.');
    let whole = parts.next()?;
    let has_dot = parts.next();
    if precision == 0 && has_dot.is_some() {
        return None;
    }
    let fraction = has_dot.unwrap_or_default();
    let fraction_scale = SCALES[precision.checked_sub(fraction.len())?];
    let remainder = decimal_digits(0, fraction)? * fraction_scale;
    let whole_val = if whole.is_empty() {
        if fraction.is_empty() {
            return None;
        }
        0
    } else {
        read_whole(whole)?
    };
    whole_val.checked_mul(scale)?.checked_add(remainder)
}

fn read_whole(text: &[u8]) -> Option<u128> {
    let mut amount: u128 = 0;
    let mut saw_digit = false;
    let mut prev_comma = false;
    for &byte in text {
        if byte == b',' {
            if !saw_digit || prev_comma {
                return None;
            }
            prev_comma = true;
            continue;
        }
        if !byte.is_ascii_digit() {
            return None;
        }
        saw_digit = true;
        prev_comma = false;
        amount = amount
            .checked_mul(10)?
            .checked_add(u128::from(byte - b'0'))?;
    }
    if !saw_digit {
        return None;
    }
    Some(amount)
}

fn decimal_digits(mut amount: u128, digits: &[u8]) -> Option<u128> {
    for &digit in digits {
        if !digit.is_ascii_digit() {
            return None;
        }
        amount = amount
            .checked_mul(10)?
            .checked_add(u128::from(digit - b'0'))?;
    }
    Some(amount)
}

fn format_amount(
    amount: u128,
    precision: usize,
    scale: u128,
    result: &mut [u8; RESULT_CAPACITY],
) -> usize {
    let mut whole = amount / scale;
    let mut fraction = (amount % scale) as u16;
    for digit in &mut result[..precision] {
        *digit = b'0' + (fraction % 10) as u8;
        fraction /= 10;
    }

    let mut length = precision;
    if precision > 0 {
        result[length] = b'.';
        length += 1;
    }

    let mut group_length = 0;
    loop {
        if group_length == 3 {
            result[length] = b',';
            length += 1;
            group_length = 0;
        }
        result[length] = b'0' + (whole % 10) as u8;
        length += 1;
        group_length += 1;
        whole /= 10;
        if whole == 0 {
            break;
        }
    }

    result[..length].reverse();
    length
}
