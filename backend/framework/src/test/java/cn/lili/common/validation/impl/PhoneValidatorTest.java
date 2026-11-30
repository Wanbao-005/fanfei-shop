package cn.lili.common.validation.impl;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class PhoneValidatorTest {
    private final PhoneValidator validator = new PhoneValidator();

    @Test
    void acceptsExistingMainlandAndExplicitInternationalFormats() {
        assertThat(validator.isValid("13800000000", null)).isTrue();
        assertThat(validator.isValid("+249900000000", null)).isTrue();
    }

    @Test
    void rejectsMissingOrMalformedNumbers() {
        assertThat(validator.isValid(null, null)).isFalse();
        assertThat(validator.isValid("", null)).isFalse();
        assertThat(validator.isValid("+012345678", null)).isFalse();
        assertThat(validator.isValid("+249abc123456", null)).isFalse();
        assertThat(validator.isValid("+1234567890123456", null)).isFalse();
        assertThat(validator.isValid("186000186000", null)).isFalse();
    }
}
