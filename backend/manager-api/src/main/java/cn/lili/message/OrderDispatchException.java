package cn.lili.message;

/** Order handlers may have partially succeeded, so replay requires review. */
public class OrderDispatchException extends RuntimeException {
    public OrderDispatchException(String message, Throwable cause) {
        super(message, cause);
    }
}
