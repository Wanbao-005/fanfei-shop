package cn.lili.message;

import cn.lili.common.properties.RocketmqCustomProperties;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.core.ListOperations;
import org.springframework.data.redis.core.StringRedisTemplate;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class RedisQueueConsumerScopeTest {
    private final StringRedisTemplate redis = mock(StringRedisTemplate.class);
    private final RocketmqCustomProperties topics = mock(RocketmqCustomProperties.class);
    private final MessageDispatcher dispatcher = mock(MessageDispatcher.class);

    private RedisQueueConsumer consumer(String selected, boolean delayed) {
        when(topics.getOrderTopic()).thenReturn("order");
        when(topics.getMemberTopic()).thenReturn("member");
        return new RedisQueueConsumer(redis, topics, dispatcher, selected, delayed);
    }

    @Test
    void selectedTopicDoesNotIncludeOtherQueues() {
        assertEquals(List.of(LiliMessageTemplate.QUEUE_PREFIX + "order"),
                consumer("order", false).buildQueueKeys());
    }

    @Test
    void defaultSelectionRetainsConfiguredQueues() {
        assertEquals(List.of(LiliMessageTemplate.QUEUE_PREFIX + "order", LiliMessageTemplate.QUEUE_PREFIX + "member"),
                consumer("", true).buildQueueKeys());
    }

    @Test
    void invalidSelectionFailsClosed() {
        assertThrows(IllegalArgumentException.class, () -> consumer("order,typo", false).buildQueueKeys());
        assertThrows(IllegalArgumentException.class, () -> consumer("order,", false).buildQueueKeys());
    }

    @Test
    void disabledDelayedConsumerDoesNotReadSortedSet() {
        ListOperations<String, String> list = mock(ListOperations.class);
        when(redis.opsForList()).thenReturn(list);
        RedisQueueConsumer consumer = consumer("order", false);
        consumer.start();
        consumer.stop();
        verify(redis, never()).opsForZSet();
    }
}
