pipeline {
  agent { label 'gradeflow-amd64' }
  options {
    skipDefaultCheckout(true)
    disableConcurrentBuilds()
    skipStagesAfterUnstable()
    timeout(time: 55, unit: 'MINUTES')
    buildDiscarder(logRotator(numToKeepStr: '25', artifactNumToKeepStr: '12'))
    timestamps()
  }
  triggers { pollSCM('H/2 * * * *') }
  parameters {
    choice(name: 'MODE', choices: ['university'], description: 'Mode de déploiement GradeFlow')
    booleanParam(name: 'NEGATIVE_TEST', defaultValue: false, description: 'Contrôle négatif isolé hors branche main')
  }
  environment {
    CI = 'true'
    REGISTRY = '172.17.0.1:5443'
    REGISTRY_CA = '/etc/gradeflow/ca.crt'
    NAMESPACE = 'gradeflow-university'
  }
  stages {
    stage('Checkout') {
      steps {
        script {
          if (params.MODE != 'university') { error('Mode non autorisé') }
          def revision = checkout scm
          env.GIT_COMMIT = revision.GIT_COMMIT
          env.GIT_BRANCH = revision.GIT_BRANCH
          env.VERSION = sh(script: 'infrastructure/jenkins/version.sh', returnStdout: true).trim()
          env.GRADEFLOW_IMAGE = "gradeflow:${env.VERSION}"
          env.REPORTS = "reports/local/jenkins/${env.BUILD_NUMBER}"
          currentBuild.displayName = "#${env.BUILD_NUMBER} ${env.GIT_COMMIT.take(12)}"
        }
        sh 'infrastructure/jenkins/ci.sh checkout'
      }
    }
    stage('Install Dependencies') {
      steps { sh 'infrastructure/jenkins/ci.sh install' }
    }
    stage('Code Quality') {
      steps { sh 'infrastructure/jenkins/ci.sh quality' }
    }
    stage('Automated Tests') {
      steps { sh 'infrastructure/jenkins/ci.sh test' }
      post {
        always {
          junit testResults: "${env.REPORTS}/*.xml", allowEmptyResults: false
        }
      }
    }
    stage('Build') {
      steps { sh 'infrastructure/jenkins/ci.sh build' }
    }
    stage('Docker Build') {
      steps {
        timeout(time: 15, unit: 'MINUTES') {
          sh 'infrastructure/jenkins/ci.sh image'
        }
      }
    }
    stage('Security Scan') {
      steps { sh 'infrastructure/jenkins/ci.sh scan' }
    }
    stage('Registry Push') {
      steps {
        withCredentials([usernamePassword(credentialsId: 'gradeflow-registry', usernameVariable: 'REG_USER', passwordVariable: 'REG_PASSWORD')]) {
          sh 'infrastructure/jenkins/ci.sh publish'
        }
      }
    }
    stage('Configuration Validation') {
      steps {
        withCredentials([file(credentialsId: 'gradeflow-kubernetes', variable: 'KUBECONFIG')]) {
          sh 'infrastructure/jenkins/ci.sh validate'
        }
      }
    }
    stage('Kubernetes Deploy') {
      steps {
        withCredentials([file(credentialsId: 'gradeflow-kubernetes', variable: 'KUBECONFIG')]) {
          sh 'infrastructure/jenkins/ci.sh deploy'
        }
      }
    }
    stage('Deployment Verification') {
      steps {
        timeout(time: 5, unit: 'MINUTES') {
          withCredentials([file(credentialsId: 'gradeflow-kubernetes', variable: 'KUBECONFIG')]) {
            sh 'infrastructure/jenkins/ci.sh verify'
          }
        }
      }
    }
    stage('Reports and Artifacts') {
      steps { sh 'infrastructure/jenkins/ci.sh summary' }
    }
  }
  post {
    always {
      script {
        if (env.REPORTS && fileExists(env.REPORTS)) {
          archiveArtifacts artifacts: "${env.REPORTS}/*", fingerprint: true, allowEmptyArchive: false
        }
        echo "GradeFlow #${env.BUILD_NUMBER} · ${env.GIT_COMMIT} · ${currentBuild.currentResult}"
      }
    }
    cleanup {
      script {
        if (env.REPORTS) {
          dir(".tmp/jenkins-${env.BUILD_NUMBER}") { deleteDir() }
          dir(env.REPORTS) { deleteDir() }
        }
      }
    }
  }
}
