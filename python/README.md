# suresuite: SuReSuite for Python

Read the data and policies your API key may see, run the platform's simulation engine on your own
computer, and start runs on the platform.

You need Python 3.11 or newer. The application serves this package under `/python/`, and you create a key
under **Developer API › API keys**.

```bash
pip install "suresuite[plots,excel] @ https://<your-app>/python/suresuite-0.1.0-py3-none-any.whl"
export SURESUITE_API_KEY="sk_test_…"
```

```python
import suresuite as ss

api = ss.connect()
ss.install_engine(api)                       # once for each Python installation
project = ss.pick_project(api, "your project id")
data = ss.dataset(api, project["id"])        # the newest version of the data
policy = ss.policy(api, project["id"])       # the newest version of the policies

result = ss.simulate(data, policy, replications=30, project_model=project["supply_chain_model"])
print(ss.kpi_table(result["run"]).to_string())
```

The same data, policies and settings give the same numbers as on the platform. Reading and `ss.simulate`
change nothing there and use none of your organization's computing time. A few functions do change
something, for example `api.run_and_wait` and `api.set_policy`.

- **Guide with examples:** the page *Python library & notebooks* in the application (`/docs/python-library`).
- **All functions with their arguments:** `docs/api/python-library.md` in the repository.

For maintainers: after a change in `suresuite/`, run `scripts/build_python_package.sh` and
`npm run notebooks:build`. The notebooks contain a copy of `client.py` and `local.py`.
