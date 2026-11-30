package cn.lili.cache.config.redis;

import org.junit.jupiter.api.Test;
import org.mockito.MockedStatic;
import org.redisson.Redisson;
import org.redisson.api.RedissonClient;
import org.redisson.config.Config;
import org.springframework.boot.data.redis.autoconfigure.DataRedisProperties;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.mockStatic;

class RedisConfigDatabaseTest {
    @Test
    void singleServerUsesConfiguredRedisDatabase() {
        DataRedisProperties properties = new DataRedisProperties();
        properties.setHost("127.0.0.1");
        properties.setPort(6379);
        properties.setDatabase(14);
        RedissonClient client = mock(RedissonClient.class);
        try (MockedStatic<Redisson> redisson = mockStatic(Redisson.class)) {
            redisson.when(() -> Redisson.create(any(Config.class))).thenAnswer(invocation -> {
                Config config = invocation.getArgument(0);
                assertThat(config.useSingleServer().getDatabase()).isEqualTo(14);
                return client;
            });
            assertThat(new RedisConfig().redisson(properties)).isSameAs(client);
        }
    }
}
