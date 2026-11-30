# Fanfei Shop

面向苏丹市场的商城项目，包含英文/阿拉伯文买家前端、Java 后端、数据库结构和本地部署配置。

## 项目结构

| 路径 | 内容 |
| --- | --- |
| `index.html`、`assets/` | 买家商城页面、样式、图片及交互逻辑 |
| `assets/js/backend-api.js` | 买家接口请求、登录状态及令牌刷新 |
| `assets/js/config.js` | 商城名称、联系方式和接口地址 |
| `assets/js/i18n.js` | 英文和阿拉伯文界面文本 |
| `assets/js/data.js` | 演示模式商品、分类和地区数据 |
| `backend/` | Lilishop Java 后端及自动化测试源码 |
| `database/` | 193 张表的结构和最小站点配置 |
| `deployment/` | MySQL、Redis 和后端容器配置 |
| `scripts/` | 启动、环境初始化和接口验证程序 |

后端包含 `buyer-api`、`manager-api`、`im-api` 和公共业务模块 `framework`。商家端和管理员端的前端项目需另行配置。

## 本地启动

准备 Node.js 20 或以上、Docker Desktop。完整搭建步骤见 [DEPLOYMENT.md](DEPLOYMENT.md)。

```powershell
node scripts/init-environment.mjs
docker compose --env-file deployment/.env -f deployment/compose.yml --profile apps up -d --build
$env:FANFEI_BUYER_API = 'http://127.0.0.1:18898'
node scripts/serve-local.mjs
```

打开 `http://127.0.0.1:8086/`。后端也可使用 JDK 21 和 Maven 3.9.x 编译并运行，见部署文档。

## 运行模式

- **后端模式**：本地代理自动配置接口地址；账号、商品、购物车和订单由买家 API 提供。
- **演示模式**：静态托管且 `apiBaseUrl` 为空时，使用样例商品及浏览器存储。

GitHub Pages 可以托管前端静态文件。公网业务接口需要单独部署 Java 后端，并在 `assets/js/config.js` 设置对应的 HTTPS 地址。

## 功能与配置

前端提供商品浏览、分类搜索、规格选择、注册登录、收藏、地址、购物车、结算、订单和物流展示的接口适配。完整的真实账号购买流程仍需验收；支付、短信、物流服务需配置并验证，支付图标仅用于展示。当前结算接口流程创建待付款订单。

界面文字支持英文和阿拉伯文。商品名称、分类和描述由后端返回，需要准备相应的多语言业务内容。金额按 SDG 显示，需确保后端价格单位一致，并配置苏丹地区和运费规则。

## 数据与配置文件

数据库包包含表结构和最小站点配置，不包含现有商品、会员、订单、收货地址或服务商凭据。首次安装后需配置账号权限、商品及业务设置。

`deployment/.env` 由初始化程序生成并被 Git 忽略。数据库、Redis 和 JWT 密钥通过环境变量传入。所有后端服务须使用相同的稳定 JWT 密钥。

## 验证

```powershell
node --test scripts/integration.test.mjs
node scripts/verify-live.mjs
```

接口验证程序需要运行中的买家后端和已配置的前端代理；商品检查需要非空商品库。验证范围与未完成的验收项目见 [INTERFACE_VERIFICATION.md](INTERFACE_VERIFICATION.md)。

## 文档

- [完整搭建与部署](DEPLOYMENT.md)
- [买家 API 配置与接口约定](BACKEND_ADAPTATION.md)
- [接口验证范围](INTERFACE_VERIFICATION.md)
- [后端模块说明](backend/README.md)

## 许可

后端 Lilishop 的许可证和版权声明见 [backend/LICENSE](backend/LICENSE) 及相应源码。前端素材和第三方依赖按各自许可使用；后端许可证不自动适用于独立编写的前端与素材。
