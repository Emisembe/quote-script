import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Signing: keystore.properties next to this project (never in git), or the {{KEY_ENV}}_* environment variables (GitHub Actions secrets).
val keyProps = Properties().apply {
    val f = rootProject.file("keystore.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}
fun key(name: String, env: String): String? = keyProps.getProperty(name) ?: System.getenv(env)

android {
    namespace = "{{PACKAGE}}"
    compileSdk = 35

    defaultConfig {
        applicationId = "{{PACKAGE}}"
        minSdk = 24
        targetSdk = 35
        versionCode = {{VERSION_CODE}}
        versionName = "{{VERSION_NAME}}"
    }

    signingConfigs {
        create("release") {
            val store = key("storeFile", "{{KEY_ENV}}_KEYSTORE_FILE")
            if (store != null) {
                storeFile = rootProject.file(store)
                storePassword = key("storePassword", "{{KEY_ENV}}_KEYSTORE_PASSWORD")
                keyAlias = key("keyAlias", "{{KEY_ENV}}_KEY_ALIAS")
                keyPassword = key("keyPassword", "{{KEY_ENV}}_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            if (key("storeFile", "{{KEY_ENV}}_KEYSTORE_FILE") != null) signingConfig = signingConfigs.getByName("release")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.webkit:webkit:1.12.1")
    // play-services pulls an old fragment library; the activity-result callbacks need 1.3+
    implementation("androidx.fragment:fragment-ktx:1.8.5")
    // Google code scanner: the phone's own fast barcode scanner, no camera permission needed
    implementation("com.google.android.gms:play-services-code-scanner:16.1.0")
}
