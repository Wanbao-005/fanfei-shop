# 完整项目搭建

## 目录

| 路径 | 内容 |
| --- | --- |
| `index.html`、`assets/` | 新买家商城前端 |
| `backend/` | Java 21 后端源码及自动化测试源码 |
| `database/001-schema.sql` | 193 张表的数据库结构，不含业务数据 |
| `database/002-site.sql` | 新建的最小 fanfei 站点配置，无账号、密码或商户密钥 |
| `deployment/` | 独立 MySQL/Redis 环境及后端容器构建配置 |
| `scripts/` | 前端启动、环境初始化及可重复执行的验证程序 |

仓库包含买家前端和全部后端 Maven 模块。商家、管理员的前端项目需另行配置。运行日志、编译产物和本地环境配置由 Git 忽略。

## 1. 生成本地配置

安装 Node.js 20 或以上、Docker Desktop。在仓库根目录执行：

```powershell
node scripts/init-environment.mjs
```

该命令生成 `deployment/.env`，为 MySQL、Redis 和 JWT 创建独立随机密钥；存在时不覆盖。文件被 Git 忽略，请自行安全保存。不要在已经初始化数据卷后随意重新生成密码。

## 2. 初始化独立数据库

```powershell
docker compose --env-file deployment/.env -f deployment/compose.yml up -d mysql redis
```

使用独立的 `fanfei-shop` Compose 项目与命名数据卷。MySQL 监听本机 13307，Redis 监听本机 16379，与原有 3307/6379 环境分开。只有空数据卷首次启动才执行两个初始化 SQL。

这是全新空业务库，不是现有商城的完整数据备份。真实账号、订单、收货地址、短信支付配置均未上传。不得把历史补丁目录直接全量重放到这份表结构上。

## 3. 编译和启动后端

容器方式（首次需要下载 Maven/JDK 基础镜像与依赖）：

```powershell
docker compose --env-file deployment/.env -f deployment/compose.yml --profile apps up -d --build
```

| 服务 | 本机地址 |
| --- | --- |
| buyer | `http://127.0.0.1:18898` |
| manager | `http://127.0.0.1:18897` |
| im | `http://127.0.0.1:18895` |

也可安装 JDK 21 和 Maven 3.9.x，在 `backend/` 执行 `mvn -DskipTests package`。手工启动 JAR 时，需把 `.env` 内的变量加载到当前进程，并设置数据库、Redis 地址；Java 不会自动读取 Compose 的 `.env`。

为了不在初始化阶段自动消费订单/会员通知，Compose 明确关闭管理服务消息消费者。开展完整交易联调前，需要按业务范围配置消息消费，并完成通知、库存、失败队列验收，不能把该默认开发配置当作正式营业配置。

## 4. 连接新前端

新开 PowerShell，在仓库根目录运行：

```powershell
$env:FANFEI_BUYER_API = 'http://127.0.0.1:18898'
node scripts/serve-local.mjs
```

打开 `http://127.0.0.1:8086/`。若旧前端仍占用 8086，先停止旧前端进程，或设置 `$env:FANFEI_FRONTEND_PORT = '8087'` 后访问对应端口。

## 初始化后还需配置

- 管理账号和权限、商家、商品、分类及必要的业务设置。仓库不提供通用管理员密码。
- 苏丹地区、运费、英文/阿拉伯文商品内容，以及实际使用的金额币种。
- 短信、支付、物流、对象存储及 MQTT 等外部服务；未配置时不能宣称可真实支付、发货或收发短信。
- 正式部署的 HTTPS、访问控制、备份、监控与恢复演练。本 Compose 的端口只对本机开放。

## 数据边界

`001-schema.sql` 是当前本地结构快照，不等同于已经解决全部历史迁移和业务兼容问题。原有本地数据库、容器数据卷和正在运行的旧服务不因发布这个仓库而被替换。界面接口的验证范围见 `INTERFACE_VERIFICATION.md`。

## 验证范围

- 全部 Maven 模块编译、打包成功；JWT 密钥相关 3 项单元测试通过。
- 使用独立 Compose 数据卷成功初始化 193 张表，会员和订单表行数均为 0；Redis 密码认证通过。
- 新构建的 buyer JAR 使用新环境变量配置连接上述空库，健康检查返回 UP，站点接口成功，商品搜索成功返回空列表。
- Compose 配置解析通过；后端 Docker 镜像完整构建与 manager/im 运行尚未实测。买家服务采用 Java JAR 验证。
