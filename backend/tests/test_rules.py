from datetime import date, timedelta

import pytest

from app.rules import RuleError, validate_block, validate_stay

T = date(2026, 12, 16)


def stay(ci_offset: int, nights: int):
    ci = T + timedelta(days=ci_offset)
    return validate_stay(ci, ci + timedelta(days=nights), today_=T, max_nights=2, advance_days=90)


@pytest.mark.parametrize("nights", [1, 2])
def test_valid_lengths(nights):
    assert stay(5, nights) == nights


@pytest.mark.parametrize("nights,code", [(0, "MIN_NIGHTS"), (-1, "MIN_NIGHTS"), (3, "MAX_NIGHTS")])
def test_invalid_lengths(nights, code):
    with pytest.raises(RuleError) as e:
        stay(5, nights)
    assert e.value.code == code


def test_same_day_allowed():
    assert stay(0, 1) == 1


def test_past_refused():
    with pytest.raises(RuleError) as e:
        stay(-1, 1)
    assert e.value.code == "PAST_DATE"


def test_day_90_allowed_day_91_refused():
    assert stay(90, 2) == 2
    with pytest.raises(RuleError) as e:
        stay(91, 1)
    assert e.value.code == "TOO_FAR"


def test_block_has_no_length_or_advance_limit():
    assert validate_block(T + timedelta(days=200), T + timedelta(days=210), today_=T) == 10
