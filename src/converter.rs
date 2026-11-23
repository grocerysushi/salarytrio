#![cfg_attr(target_arch = "wasm32", no_std)]

#[cfg(target_arch = "wasm32")]
use core::panic::PanicInfo;
use core::slice;

const INPUT_CAPACITY: usize = 64;
const RESULT_CAPACITY: usize = 52;
// 0: hourly, 1: monthly, 2: yearly, 3: bi-weekly, 4: weekly, 5: daily, 6: semi-monthly
const PERIODS: usize = 7;
const SCALES: [u128; 5] = [1, 10, 100, 1_000, 10_000];

static mut INPUT: [u8; INPUT_CAPACITY] = [0; INPUT_CAPACITY];
static mut RESULTS: [[u8; RESULT_CAPACITY]; PERIODS] = [[0; RESULT_CAPACITY]; PERIODS];
static mut LENGTHS: [u32; PERIODS] = [0; PERIODS];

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
pub extern "C" fn input_capacity() -> u32 {
    INPUT_CAPACITY as u32
}

#[no_mangle]
pub extern "C" fn result_ptr(period: u32) -> u32 {
    if period as usize >= PERIODS {
        return 0;
    }
    (&raw const RESULTS)
        .cast::<u8>()
        .wrapping_add(period as usize * RESULT_CAPACITY) as u32
}

#[no_mangle]
pub extern "C" fn result_len(period: u32) -> u32 {
    // The browser makes synchronous calls into a single-threaded module.
    let lengths = unsafe { &*(&raw const LENGTHS) };
    lengths.get(period as usize).copied().unwrap_or(0)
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
    // Rates scaled by 500 so total_days = weeks * 5 is exact.
    let base_rates = [
        u128::from(hours_per_week_hundredths) * total_days, // 0: hourly
        6_000,                                              // 1: monthly
        500,                                                // 2: yearly
        weeks * 250,                                        // 3: bi-weekly
        weeks * 500,                                        // 4: weekly
        weeks * 2_500,                                      // 5: daily
        12_000,                                             // 6: semi-monthly
    ];
    let (Some(&source_rate), Some(&scale)) = (
        base_rates.get(source as usize),
        SCALES.get(minor_units as usize),
    ) else {
        return -1;
    };
    if len as usize > INPUT_CAPACITY {
        return -1;
    }
    let text = unsafe { slice::from_raw_parts((&raw const INPUT).cast::<u8>(), len as usize) };
    if text.is_empty() {
        return 0;
    }
    if text == b"." {
        return if minor_units == 0 { -1 } else { 0 };
    }
    let Some(amount) = read_amount(text, minor_units as usize, scale) else {
        return -1;
    };

    // Output 0: effective hourly rate per worked hour (assuming days off are paid).
    // Outputs 1..6: adjusted monthly, yearly, bi-weekly, weekly, daily, semi-monthly (assuming days off are unpaid).
    let worked_hourly_divisor = u128::from(hours_per_week_hundredths) * worked_days;
    let mut converted = [0u128; PERIODS];

    // Period 0: amount * source_rate / worked_hourly_divisor
    {
        let divisor = worked_hourly_divisor;
        let remainder = divide_rounded((amount % divisor) * source_rate, divisor);
        let Some(value) = (amount / divisor)
            .checked_mul(source_rate)
            .and_then(|whole| whole.checked_add(remainder))
        else {
            return -1;
        };
        converted[0] = value;
    }

    // Periods 1..6: unadjusted_period * worked_days / total_days
    for period in 1..PERIODS {
        let divisor = base_rates[period] * total_days;
        let multiplier = source_rate * worked_days;
        let remainder = divide_rounded((amount % divisor) * multiplier, divisor);
        let Some(value) = (amount / divisor)
            .checked_mul(multiplier)
            .and_then(|whole| whole.checked_add(remainder))
        else {
            return -1;
        };
        converted[period] = value;
    }

    let results = unsafe { &mut *(&raw mut RESULTS) };
    for (period, value) in converted.into_iter().enumerate() {
        lengths[period] = format_amount(
            value,
            minor_units as usize,
            scale,
            &mut results[period],
        ) as u32;
    }
    1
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
    // Each rate gives the number of periods per year in hundredths.
    let rates = [
        u128::from(hours_per_week_hundredths) * weeks, // 0: hourly
        1_200,                                         // 1: monthly (12/yr)
        100,                                           // 2: yearly (1/yr)
        weeks * 50,                                    // 3: bi-weekly (weeks/2 per yr = 2 weeks pay)
        weeks * 100,                                   // 4: weekly (weeks/yr)
        weeks * 500,                                   // 5: daily (5 workdays/week)
        2_400,                                         // 6: semi-monthly (24/yr)
    ];
    let (Some(&rate), Some(&from_scale), Some(&to_scale)) = (
        rates.get(source as usize),
        SCALES.get(from_minor_units),
        SCALES.get(to_minor_units),
    ) else {
        return -1;
    };
    if len as usize > INPUT_CAPACITY {
        return -1;
    }
    let text = unsafe { slice::from_raw_parts((&raw const INPUT).cast::<u8>(), len as usize) };
    if text.is_empty() {
        return 0;
    }
    if text == b"." {
        return if from_minor_units == 0 { -1 } else { 0 };
    }
    let Some(amount) = read_amount(text, from_minor_units, from_scale)
        .and_then(|amount| rescale(amount, from_scale, to_scale))
    else {
        return -1;
    };

    let mut converted = [0; PERIODS];
    for (period, divisor) in rates.into_iter().enumerate() {
        // Divide before multiplying so a large amount with a representable result stays valid.
        let remainder = divide_rounded((amount % divisor) * rate, divisor);
        let Some(value) = (amount / divisor)
            .checked_mul(rate)
            .and_then(|whole| whole.checked_add(remainder))
        else {
            return -1;
        };
        converted[period] = value;
    }

    let results = unsafe { &mut *(&raw mut RESULTS) };
    for (period, amount) in converted.into_iter().enumerate() {
        lengths[period] = format_amount(
            amount,
            to_minor_units,
            to_scale,
            &mut results[period],
        ) as u32;
    }
    1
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
    // Require at least one digit overall so bare commas like "," or ",," are rejected.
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
    // Allow commas anywhere within the integer part (excluding leading or consecutive commas)
    // so live typing ("36,000"), mid-string edits ("1174,880"), and Indian grouping ("1,00,000")
    // do not flash errors while the user types.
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
