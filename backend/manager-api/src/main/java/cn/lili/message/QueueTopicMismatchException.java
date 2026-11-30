package cn.lili.message;

/** A message was found in a queue that does not match its declared topic. */
public class QueueTopicMismatchException extends RuntimeException {
    public QueueTopicMismatchException() {
        super("Queue key does not match message topic");
    }
}
