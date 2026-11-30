package cn.lili.listener;

import cn.lili.event.OrderStatusChangeEvent;
import cn.lili.message.OrderDispatchException;
import cn.lili.message.QueueMessage;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.nio.charset.StandardCharsets;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class OrderMessageFailureTest {
    @Test
    void reportsFailureAfterAllowingOtherHandlersToRun() {
        OrderStatusChangeEvent failed = mock(OrderStatusChangeEvent.class);
        OrderStatusChangeEvent succeeding = mock(OrderStatusChangeEvent.class);
        doThrow(new IllegalStateException("test failure")).when(failed).orderChange(any());
        OrderMessageListener listener = new OrderMessageListener();
        ReflectionTestUtils.setField(listener, "orderStatusChangeEvents", List.of(failed, succeeding));
        QueueMessage message = new QueueMessage("order", "STATUS_CHANGE",
                "{\"orderSn\":\"test-order\",\"newStatus\":\"CANCELLED\"}".getBytes(StandardCharsets.UTF_8));

        assertThrows(OrderDispatchException.class, () -> listener.onMessage(message));
        verify(succeeding).orderChange(any());
    }
}
