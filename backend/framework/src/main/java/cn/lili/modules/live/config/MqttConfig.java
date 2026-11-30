package cn.lili.modules.live.config;

/**
 * MQTT消息工具配置
 *
 * @author chc
 * @since 2022/6/2114:46
 */
public class MqttConfig {
    // 本地测试 broker；正式环境必须通过配置注入项目自有 MQTT 服务
    public static final String BROKER_URL = "ws://127.0.0.1:1883/mqtt";
    public static final String CLIENT_ID_PUBLISHER = "java-publisher-" + System.currentTimeMillis();
    public static final String CLIENT_ID_SUBSCRIBER = "java-subscriber-" + System.currentTimeMillis();
    public static final String DEFAULT_TOPIC_PREFIX = "app/data/";

    public static final String LIVE = "live/";
}
