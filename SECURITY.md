# Security

Please do not open a public issue for a security problem. Report it [privately on GitHub](https://github.com/ahmadnathanfirdaus/compose-typescript/security/advisories/new). Only the maintainer can read it there.

Say what somebody could do with it, and how to see it happen. One person maintains this project in their free time, so an answer can take some days.

Repairs are made for the newest version only. See [CHANGELOG.md](CHANGELOG.md).

Of special interest: HTML that is written without escaping, on the server or in the browser; data of one visitor that reaches another in server rendering; and files outside of the project that the dev server or a build gives away.
