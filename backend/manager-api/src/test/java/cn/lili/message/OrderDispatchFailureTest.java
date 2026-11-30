package cn.lili.message;

import cn.lili.common.properties.RocketmqCustomProperties;
import com.alibaba.fastjson2.JSON;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.core.ListOperations;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.test.util.ReflectionTestUtils;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class OrderDispatchFailureTest {
    @Test
    void unknownTopicGoesToFailedQueueWithoutRetry() {
        StringRedisTemplate redis = mock(StringRedisTemplate.class);
        ListOperations<String, String> list = mock(ListOperations.class);
        when(redis.opsForList()).thenReturn(list);
        MessageDispatcher dispatcher = new MessageDispatcher(mock(RocketmqCustomProperties.class),
                null, null, null, null, null, null, null, null, null, null);
        RedisQueueConsumer consumer = new RedisQueueConsumer(redis, mock(RocketmqCustomProperties.class), dispatcher, "", false);
        String json = JSON.toJSONString(new QueueMessage("unknown-topic", "STATUS_CHANGE", new byte[]{1}));

        ReflectionTestUtils.invokeMethod(consumer, "dispatchJson", json, LiliMessageTemplate.QUEUE_PREFIX + "unknown-topic");

        verify(list).leftPush(RedisQueueConsumer.FAILED_KEY, json);
        verify(redis, never()).opsForZSet();
    }

    @Test
    void invalidMessagesGoToFailedQueueWithoutDispatchOrRetry() {
        StringRedisTemplate redis = mock(StringRedisTemplate.class);
        ListOperations<String, String> list = mock(ListOperations.class);
        when(redis.opsForList()).thenReturn(list);
        MessageDispatcher dispatcher = mock(MessageDispatcher.class);
        RedisQueueConsumer consumer = new RedisQueueConsumer(redis, mock(RocketmqCustomProperties.class), dispatcher, "", false);

        for (String json : new String[]{"null", "{}", "{\"topic\":\"  \"}"}) {
            ReflectionTestUtils.invokeMethod(consumer, "dispatchJson", json, LiliMessageTemplate.QUEUE_PREFIX + "order");
            verify(list).leftPush(RedisQueueConsumer.FAILED_KEY, json);
        }
        verifyNoInteractions(dispatcher);
        verify(redis, never()).opsForZSet();
    }

    @Test
    void partiallyHandledOrderGoesToFailedQueueWithoutAutomaticRetry() {
        StringRedisTemplate redis = mock(StringRedisTemplate.class);
        ListOperations<String, String> list = mock(ListOperations.class);
        when(redis.opsForList()).thenReturn(list);
        MessageDispatcher dispatcher = mock(MessageDispatcher.class);
        doThrow(new OrderDispatchException("partial failure", new IllegalStateException()))
                .when(dispatcher).dispatch(any());
        RedisQueueConsumer consumer = new RedisQueueConsumer(redis, mock(RocketmqCustomProperties.class), dispatcher, "", false);
        String json = JSON.toJSONString(new QueueMessage("order", "STATUS_CHANGE", new byte[]{1}));

        ReflectionTestUtils.invokeMethod(consumer, "dispatchJson", json, LiliMessageTemplate.QUEUE_PREFIX + "order");

        verify(list).leftPush(RedisQueueConsumer.FAILED_KEY, json);
        verify(redis, never()).opsForZSet();
    }

    @Test
    void matchingQueueAndTopicAreDispatched() {
        StringRedisTemplate redis = mock(StringRedisTemplate.class);
        MessageDispatcher dispatcher = mock(MessageDispatcher.class);
        RedisQueueConsumer consumer = new RedisQueueConsumer(redis, mock(RocketmqCustomProperties.class), dispatcher, "", false);
        String json = JSON.toJSONString(new QueueMessage("order", "STATUS_CHANGE", new byte[]{1}));

        ReflectionTestUtils.invokeMethod(consumer, "dispatchJson", json, LiliMessageTemplate.QUEUE_PREFIX + "order");

        verify(dispatcher).dispatch(any(QueueMessage.class));
        verifyNoInteractions(redis);
    }

    @Test
    void queueTopicMismatchIsQuarantinedBeforeDispatch() {
        StringRedisTemplate redis = mock(StringRedisTemplate.class);
        ListOperations<String, String> list = mock(ListOperations.class);
        when(redis.opsForList()).thenReturn(list);
        MessageDispatcher dispatcher = mock(MessageDispatcher.class);
        RedisQueueConsumer consumer = new RedisQueueConsumer(redis, mock(RocketmqCustomProperties.class), dispatcher, "", false);
        String json = JSON.toJSONString(new QueueMessage("member", "STATUS_CHANGE", new byte[]{1}));

        ReflectionTestUtils.invokeMethod(consumer, "dispatchJson", json, LiliMessageTemplate.QUEUE_PREFIX + "order");

        verify(list).leftPush(RedisQueueConsumer.FAILED_KEY, json);
        verifyNoInteractions(dispatcher);
        verify(redis, never()).opsForZSet();
    }
}
