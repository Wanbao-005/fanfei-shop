package cn.lili.message;

/** A message topic cannot be routed with the current configuration. */
public class UnknownQueueTopicException extends RuntimeException {
    public UnknownQueueTopicException(String topic) {
        super("Unknown queue topic: " + topic);
    }
}
