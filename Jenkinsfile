// =============================================================================
//  Jenkinsfile: OAN Campaigns UI (the Campaign Manager portal, Next.js).
//
//  main     -> build the image from the Dockerfile, push it, deploy the `campaigns-ui` release to
//              the dev cluster next to the backend (ci/deploy-helm.sh).
//  staging  -> the same with helm/environments/staging and the staging kubeconfig.
//  other    -> nothing (pull requests are checked by GitHub Actions).
//
//  Tag: <package.json version>-<branch>.<build>, e.g. 0.1.0-main.7.
//  Agent needs: docker (+buildx), aws cli v2, git. Deploy agent (label oan-ci-deploy): helm, kubectl.
//  Credentials: AWS_ACCOUNT_ID (string), oan-dev-kubeconfig and oan-qa-kubeconfig (files).
// =============================================================================
pipeline {
  agent any

  options {
    timestamps()
    disableConcurrentBuilds()
    buildDiscarder(logRotator(numToKeepStr: '30'))
    timeout(time: 45, unit: 'MINUTES')
  }

  environment {
    AWS_REGION          = 'ap-south-1'
    ECR_REPO            = 'eoan/oan-campaigns/campaigns-ui'
    CAMPAIGNS_NAMESPACE = 'campaigns'
  }

  stages {
    stage('Resolve') {
      when { anyOf { branch 'main'; branch 'staging' } }
      steps {
        script {
          def version = sh(returnStdout: true, script: "node -p 'require(\"./package.json\").version'").trim()
          env.IMMUTABLE_TAG = "${version}-${env.BRANCH_NAME}.${env.BUILD_NUMBER}"
          env.DEPLOY_ENV = env.BRANCH_NAME == 'staging' ? 'staging' : 'dev'
          echo "branch=${env.BRANCH_NAME} tag=${env.IMMUTABLE_TAG} env=${env.DEPLOY_ENV}"
        }
      }
    }

    stage('Build and push image') {
      when { anyOf { branch 'main'; branch 'staging' } }
      steps {
        withCredentials([string(credentialsId: 'AWS_ACCOUNT_ID', variable: 'AWS_ACCOUNT_ID')]) {
          sh '''#!/usr/bin/env bash
            set -euo pipefail
            REGISTRY="${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com"
            IMAGE_URI="${REGISTRY}/${ECR_REPO}"
            DOCKER_BUILDKIT=1 docker buildx build \
              --label org.opencontainers.image.revision="$(git rev-parse HEAD)" \
              --tag "${IMAGE_URI}:${IMMUTABLE_TAG}" --tag "${IMAGE_URI}:${BRANCH_NAME}-latest" \
              --load .
            aws ecr get-login-password --region "${AWS_REGION}" | docker login --username AWS --password-stdin "${REGISTRY}"
            aws ecr describe-repositories --region "${AWS_REGION}" --repository-names "${ECR_REPO}" >/dev/null 2>&1 \
              || aws ecr create-repository --region "${AWS_REGION}" --repository-name "${ECR_REPO}" >/dev/null
            docker push "${IMAGE_URI}:${IMMUTABLE_TAG}"
            docker push "${IMAGE_URI}:${BRANCH_NAME}-latest"
            docker rmi "${IMAGE_URI}:${IMMUTABLE_TAG}" "${IMAGE_URI}:${BRANCH_NAME}-latest" || true
          '''
        }
      }
    }

    stage('Deploy') {
      when { beforeAgent true; anyOf { branch 'main'; branch 'staging' } }
      agent { label 'oan-ci-deploy' }
      options { timeout(time: 20, unit: 'MINUTES') }
      steps {
        checkout scm
        withCredentials([file(credentialsId: env.BRANCH_NAME == 'staging' ? 'oan-qa-kubeconfig' : 'oan-dev-kubeconfig', variable: 'KUBECONFIG')]) {
          sh 'bash ci/deploy-helm.sh'
        }
      }
    }
  }
}
