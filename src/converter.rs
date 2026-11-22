#![no_std]

use core::{panic::PanicInfo, slice};

const INPUT_CAPACITY: usize = 64;
const RESULT_CAPACITY: usize = 52;
const RATES: [u128; 3] = [40 * 52, 12, 1];
const SCALES: [u128; 5] = [1, 10, 100, 1_000, 10_000];

static mut INPUT: [u8; INPUT_CAPACITY] = [0; INPUT_CAPACITY];
static mut RESULTS: [[u8; RESULT_CAPACITY]; RATES.len()] = [[0; RESULT_CAPACITY]; RATES.len()];
static mut LENGTHS: [u32; RATES.len()] = [0; RATES.len()];

#[panic_handler]
fn panic(_: &PanicInfo<'_>) -> ! {
    core::arch::wasm32::unreachable()
}

#[no_mangle]
pub extern "C" fn input_ptr() -> u32 {
    (&raw mut INPUT).cast::<u8>() as u32
}

#[no_mangle]
pub extern "C" fn result_ptr(period: u32) -> u32 {
    if period as usize >= RATES.len() {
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
pub extern "C" fn convert(len: u32, source: u32, minor_units: u32) -> i32 {
    calculate(len, source, minor_units as usize, minor_units as usize)
}

#[no_mangle]
pub extern "C" fn rebase_currency(
    len: u32,
    source: u32,
    from_minor_units: u32,
    to_minor_units: u32,
) -> i32 {
    calculate(
        len,
        source,
        from_minor_units as usize,
        to_minor_units as usize,
    )
}

fn calculate(len: u32, source: u32, from_minor_units: usize, to_minor_units: usize) -> i32 {
    let lengths = unsafe { &mut *(&raw mut LENGTHS) };
    lengths.fill(0);

    let (Some(&rate), Some(&from_scale), Some(&to_scale)) = (
        RATES.get(source as usize),
        SCALES.get(from_minor_units),
        SCALES.get(to_minor_units),
    ) else {
        return -1;
    };
    if len as usize > INPUT_CAPACITY {
        return -1;
    }
    let text = unsafe { slice::from_raw_parts((&raw const INPUT).cast::<u8>(), len as usize) };
    let text = text.strip_prefix(b"$").unwrap_or(text);
    if text.is_empty() || text == b"." {
        return 0;
    }
    let Some(yearly) = read_amount(text, from_minor_units, from_scale)
        .and_then(|amount| rescale(amount, from_scale, to_scale))
        .and_then(|amount| amount.checked_mul(rate))
    else {
        return -1;
    };

    let results = unsafe { &mut *(&raw mut RESULTS) };
    for (period, divisor) in RATES.into_iter().enumerate() {
        lengths[period] = format_amount(
            divide_rounded(yearly, divisor),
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
    let fraction = parts.next().unwrap_or_default();
    let fraction_scale = SCALES[precision.checked_sub(fraction.len())?];
    let remainder = decimal_digits(0, fraction)? * fraction_scale;
    read_whole(whole)?
        .checked_mul(scale)?
        .checked_add(remainder)
}

fn read_whole(text: &[u8]) -> Option<u128> {
    if text.is_empty() {
        return Some(0);
    }

    let mut groups = text.split(|&byte| byte == b',').peekable();
    let first = groups.next()?;
    if first.is_empty() || (groups.peek().is_some() && first.len() > 3) {
        return None;
    }

    let mut amount = decimal_digits(0, first)?;
    for group in groups {
        if group.len() != 3 {
            return None;
        }
        amount = decimal_digits(amount, group)?;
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
