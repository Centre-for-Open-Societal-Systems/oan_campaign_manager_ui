"""Package helm/oan-campaigns-ui with this build's image, promote it to staging and publish it to oan-helm.

Run by the Jenkins stages of every develop and staging build. The steps are oan-helm's scripts/ci/app_chart.py;
this file only holds the constants of this repository and loads that file at OAN_HELM_REF:

    package_chart.py version   the chart version, also the image tag: <version>-develop.<BUILD_NUMBER> on develop,
                               <version>-staging.<BUILD_NUMBER> on staging
    package_chart.py package   develop: writes built-chart/oan-campaigns-ui-<version>.tgz with the image pinned by digest
    package_chart.py promote   staging: the develop chart of this source tree, its image also tagged for staging
    package_chart.py publish   adds built-chart/ to repository/<branch>/ of oan-helm

On main the version is <version>-rc.<BUILD_NUMBER>, a release candidate for UAT: promote takes the staging chart of this
source tree, and publish adds it to repository/staging/, the channel oan-helm keeps -rc versions in.

See the docstring of app_chart.py for the environment each action needs.
"""

import importlib.util
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OAN_HELM = "https://github.com/Centre-for-Open-Societal-Systems/oan-helm.git"
OAN_HELM_REF = "9e65eb8d78801c14d023355cdfc0cae730267423"
# main only: the first pin knows no version but -develop and -staging.
OAN_HELM_REF_MAIN = "11655c09165d204cd8d39e84c47c14d1c9e0bc67"

CONFIG = {
    "chart": "oan-campaigns-ui",
    "source_repository": "Centre-for-Open-Societal-Systems/oan_campaign_manager_ui",
    "release_name": "campaigns-ui",
    "release_namespace": "campaigns",
    "values_overlay": "helm/environments/dev/oan-campaigns-ui.yaml",
    "image_path": "image",
    "version": {"file": "init.yaml", "pattern": r"(?m)^version:\s*(\d+\.\d+\.\d+)\s*$"},
    "promote": {
        "release_name": "campaigns-ui",
        "release_namespace": "campaigns",
        "values_overlay": "helm/environments/staging/oan-campaigns-ui.yaml",
    },
}


def load_app_chart(work, ref):
    """scripts/ci of oan-helm at ref, without its repository/ archives."""
    target = work / "oan-helm"
    for command in (
        ["git", "clone", "--quiet", "--filter=blob:none", "--sparse", "--no-checkout", OAN_HELM, str(target)],
        ["git", "sparse-checkout", "set", "scripts/ci"],
        ["git", "checkout", "--quiet", ref],
    ):
        subprocess.run(command, cwd=str(target if command[1] != "clone" else ROOT), check=True)
    spec = importlib.util.spec_from_file_location("oan_app_chart", target / "scripts/ci/app_chart.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def release_candidate(module, config, env):
    """main: promote from the staging channel instead of develop, as -rc.<BUILD_NUMBER>, with the UAT values."""
    load_promote = module.load_promote

    def from_staging():
        promote = load_promote()
        promote.CHANNEL = promote.CHANNEL.replace("/repository/develop/", "/repository/staging/")
        return promote

    module.load_promote = from_staging
    overlay = f"helm/environments/uat/{config['chart']}.yaml"
    config = {**config, "promote": {**config["promote"], "values_overlay": overlay}}
    return config, {**env, "BRANCH_NAME": "rc"}


if __name__ == "__main__":
    work = Path(tempfile.mkdtemp(prefix="oan-helm-"))
    try:
        config, env = CONFIG, dict(os.environ)
        on_main = env.get("BRANCH_NAME") == "main"
        app_chart = load_app_chart(work, OAN_HELM_REF_MAIN if on_main else OAN_HELM_REF)
        if on_main:
            config, env = release_candidate(app_chart, config, env)
        sys.exit(app_chart.main(config, ROOT, env=env))
    finally:
        shutil.rmtree(str(work), ignore_errors=True)
