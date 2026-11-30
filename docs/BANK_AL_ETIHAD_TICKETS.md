# Card payment development

This integration uses a hosted payment form, verifies signed checkout results on the server, and reconciles notifications with orders. The default example uses sandbox mode and keeps checkout disabled. Use synthetic orders and mock payment responses for automated development tests.

To configure a test environment, supply the server-only settings documented by name in `.env.example`. Obtain test merchant access and provider instructions through the bank. Keep live credentials, gateway certificates, webhook signing material, merchant terms, and real orders outside Git.
