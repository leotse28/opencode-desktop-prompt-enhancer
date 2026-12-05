# opencode-desktop-prompt-enhancer

[English](README.md) | [简体中文](README.zh.md) | [日本語](README.ja.md) | [한국어](README.ko.md) | [Español](README.es.md) | [Français](README.fr.md)

OpenCode **Desktop** GUI 플러그인(실험적 채널)과 서버 측 런타임 가드입니다. 세션 composer의 초안을 **현재 모델**로 더 명확하고 실행 가능한 프롬프트로 다시 씁니다. 스타일은 두 가지(4개 섹션 지시와 안내형 5개 섹션 지시)이며, 에이전트가 추론 언어 선택을 반복하지 않도록 합니다.

## 제공 기능

- **Enhance** — `/enhance` 명령 또는 composer 위의 **Enhance** 필. 현재 초안을 일반 텍스트로 읽고(`@text` 멘션은 읽으며 첨부 파일은 읽지 않음), composer의 현재 모델로 다시 쓴 뒤 결과를 **곧바로 composer에 기록**합니다. 미리보기나 확인 대화상자는 없습니다.
- **Enhance 2(안내형)** — `/enhance2` 명령 또는 **Enhance 2** 필. 결과는 5개 섹션 — `## Goal`, `## Context`, `## Done Looks Like`, `## Avoid`, `## Check Your Work` — 을 사용하고, 끝에 대상 에이전트가 시작 전에 최대 5개의 확인 질문을 하라는 줄을 붙입니다.
- **고정 섹션 출력** — 클래식 스타일은 항상 `## Goal`, `## Context`, `## Constraints`, `## Output Requirements` 순서로 출력되어 하위 에이전트가 파싱하기 쉽습니다.
- **Undo** — 토스트 동작, **Undo** 필, 또는 `/enhance-undo`로 다시 쓰기 전 초안을 복원합니다. 세션마다 최근 1회를 유지하며 플러그인을 다시 로드하면 사라집니다.
- **세션 바인딩과 세션 간 전달** — 한 번의 실행은 시작한 세션에 속합니다. 모델이 실행되는 동안 다른 세션으로 이동하면 결과는 해당 세션을 위해 메모리에 보류되고, 돌아오면 자동으로 composer에 기록됩니다. 다른 세션의 초안에는 절대 기록되지 않으며 Undo도 세션별로 유지됩니다.
- **세션별 실행 상태** — 실행 중인 세션만 명령과 필이 비활성화되고 다른 세션은 그대로 사용할 수 있습니다.
- **언어 제어** — 출력 언어는 기본적으로 초안을 따릅니다. `/enhance-lang auto|zh|en`으로 선택하며 선택은 저장됩니다.
- **모델 준비 대기** — 처음 사용할 때 composer의 모델 카탈로그를 잠시 기다리고, "Model not found"가 오면 서버 카탈로그가 안정될 때까지 몇 번 재시도합니다.
- **서버 측 추론 언어 가드** — 모든 에이전트 루프 요청(기본 에이전트, 하위 에이전트, 도구 연속 실행)에 system 수준 지시를 하나 추가합니다. 기존 system 파트는 유지되며 추가는 멱등입니다.
- **구체적인 실패 이유** — 실패 시 토스트에 원인(예: `UnexpectedStatus: 502`)을 표시합니다. 연결 수준 오류와 게이트웨이 오류는 쉬운 말로 설명하고 원시 오류는 상세 정보로 남깁니다.
- **자동 전송 없음** — 프롬프트는 composer에 남아 있으며 검토와 전송은 사용자가 합니다.

## 요구 사항

- OpenCode Desktop **2.2.6** — 데스크톱 런타임이 `@opencode/plugin/gui`를 제공합니다. 타입은 2.2.6에서 검증했습니다.
- 서버 가드는 `@opencode/plugin` **2.3.0**을 사용합니다.
- `dist/server.js`와 `dist/gui-experimental.cjs` 모두 Desktop CLI **2.4.3**에서 로딩을 스모크 테스트했습니다.
- GUI 플러그인 채널은 2.2 계열에서 여전히 **experimental**이며 마이너 버전 사이에 형태가 바뀔 수 있습니다. 로컬 버전에 맞춰 빌드하고 마운트하십시오.

## 설치

### 방법 1 — GitHub에서 설치(권장, 사전 빌드 번들 포함)

```sh
opencode plugin add github:leotse28/opencode-desktop-prompt-enhancer
```

또는 **전역** `~/.config/opencode/opencode.json`에 추가합니다(Desktop은 이 파일만 읽습니다).

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["github:leotse28/opencode-desktop-prompt-enhancer"]
}
```

> 일부 오래된 OpenCode V2 빌드는 `github:` 사양 처리가 불안정합니다. 설치가 실패하면 방법 2를 사용하십시오.

### 방법 2 — 소스에서 빌드

```sh
git clone https://github.com/leotse28/opencode-desktop-prompt-enhancer.git
cd opencode-desktop-prompt-enhancer
npm install       # 빌드 의존성
npm run typecheck # 타입 검사
npm run build     # dist/server.js와 dist/gui-experimental.cjs 생성
# 소스 수정 후: npm run dev (vite build --watch)
```

그다음 클론한 디렉터리의 **절대 경로**를 전역 `~/.config/opencode/opencode.json`의 `plugins` 배열에 추가합니다.

```jsonc
{ "plugins": ["C:/Users/BY/OpencodeProjects/opencode-desktop-prompt-enhancer"] }
```

상대 경로는 설정 파일이 있는 디렉터리를 기준으로 해석되고, 절대 경로는 그대로 사용됩니다. 명령이 나타나지 않으면 Desktop을 다시 시작하거나 Settings > Extensions > Plugins에서 로드 상태, 토글, Reload를 확인하십시오.

## 사용법

| 트리거 | 동작 |
|---|---|
| `/enhance` | 현재 초안을 다시 씀(4개 섹션) |
| **Enhance** 필 | `/enhance`와 같음. 실행 중에는 라벨이 "Enhancing…"으로 바뀜 |
| `/enhance2` | 안내형 5개 섹션 스타일로 현재 초안을 다시 씀 |
| **Enhance 2** 필 | `/enhance2`와 같음. 실행 중에는 라벨이 "Enhancing…"으로 바뀜 |
| `/enhance-undo` | 최근 다시 쓰기 전 초안으로 복원 |
| **Undo** 필 | `/enhance-undo`와 같음 |
| `/enhance-lang auto\|zh\|en` | 다시 쓴 프롬프트의 언어를 선택하고 저장 |
| 토스트의 "Undo" 동작 | 교체 성공 후 원래대로 복원 |

초안이 비어 있으면 오류 대신 안내를 표시합니다. 모델을 확인할 수 없거나 모델이 사용 가능한 텍스트를 반환하지 않으면 초안은 그대로 두고 토스트로 이유를 설명합니다.

## 동작 경계(설계상의 절충)

- **초안을 제자리에서 교체하며 전송하지 않습니다.** 결정은 사용자에게 남습니다. v0.3.1부터 교체는 완전 자동이며 Undo가 안전망입니다.
- **현재 라우팅된 세션**의 composer만 읽고 씁니다. Home, 초안 페이지, 하위 에이전트 세션에는 composer가 없으며, 이 경우 추측하지 않고 사실대로 보고합니다.
- **세션 간 전달은 메모리에서만 이루어집니다.** 보류된 결과는 세션 전환은 견디지만 플러그인 재로드나 앱 재시작 시 사라집니다.
- 다시 쓰기는 데스크톱 내장 무상태 생성 엔드포인트(`experimental.generate.text`, 인수 `{prompt, model}`)를 `composer.model()`의 모델로 호출합니다. 이 엔드포인트는 **experimental**이며 설정한 모델과 할당량으로 과금됩니다.
- 초안과 생성 텍스트는 메모리에서만 다루며 영구 저장하지 않습니다. 영구 저장되는 설정은 언어 선택 하나뿐입니다.
- 미구현: 다단계 Undo 기록(최근 1회만), 설정 UI, 세션 전환 시 자동 실행(호스트가 전환 이벤트 구독을 제공하지 않음. 현재는 "세션 간 전달"이며 "전환 시 자동 실행"이 아님).

## 버전 기록

| 버전 | 주요 내용 |
|---|---|
| v0.5.0 | Enhance 2 안내형 스타일. `/enhance-lang`. 모델 카탈로그 대기와 "Model not found" 재시도. Undo를 세션별로 유지. 연결·게이트웨이 실패를 쉬운 말로 표시. 기록 확인 |
| v0.4.0 | 서버 측 언어 가드: `context` 훅이 기본 에이전트, 하위 에이전트, 도구 연속 실행에 system 수준 언어 해결 지시를 추가 |
| v0.3.1 | 완전 자동 교체: 미리보기 대화상자를 제거하고 결과를 곧바로 composer에 기록 |
| v0.3.0 | 세션 간 전달: 실행 중 이동해도 결과를 보류하고 돌아오면 기록 |
| v0.2.1 | 추가 지시 제거. 실패 토스트에 구체적 이유 표시. 세션 바인딩으로 오배송 방지. 4개 섹션 구조화 출력 |
| v0.2.0 | Undo, 추가 지시, 언어 제어, 빈 초안 안내 |
| v0.1.0 | 첫 릴리스: `/enhance` 명령과 Enhance 버튼, 직접 교체 |

## 설계 기록(ADR-lite)

- 배경과 선택지: 서버 플러그인이 RPC로 다시 쓰기 엔드포인트를 노출하는 방식과 GUI가 무상태 생성 엔드포인트를 직접 호출하는 방식. 언어 루프 방지는 설명문에만 두거나 런타임 훅에 둘 수 있습니다.
- 선택: 프롬프트 다시 쓰기는 GUI가 담당하고, 서버의 `context` 훅이 에이전트 프롬프트를 교체하지 않은 채 언어 해결 가드를 추가합니다.
- 결과: GUI는 여전히 `experimental.generate.text`를 직접 호출합니다. 서버 훅은 기존 system 파트를 유지하고 멱등입니다. 소스 수정에는 재빌드가 필요합니다. GUI API는 experimental이며 버전에 강하게 결합됩니다.

## 제거

`opencode.json`의 `plugins` 배열에서 해당 항목을 삭제하고 디렉터리를 삭제합니다.

## 상태(솔직한 기록)

- 2026-12-05 기준으로 세 개의 핵심 테스트 스크립트가 빌드된 `dist/`에 대해 통과했습니다: `test-build-prompt.cjs`(32개 어서션), `test-language-guard.cjs`(7개 어서션), `test-undo-action.cjs`(4개 어서션). 총 43개 어서션, 실패 0개입니다.
- 현재 트리는 실행 상태를 세션별로 분리하고 Undo도 세션별로 유지하며, 순수 판정을 `undoAction`, `networkCause`, `statusOf`, `gatewayCause`, `responseText`로 분리했습니다. 모두 위 어서션으로 확인했습니다.
- Desktop CLI 2.4.3 로그에서 `dist/server.js`와 `dist/gui-experimental.cjs`가 모두 로드되는 것을 확인했습니다. 주입되는 가드에 대한 실제 요청 수준 캡처는 수행하지 않았습니다.
- Desktop 내 실제 렌더링, 토스트, 모델 호출, 세션 간 전달은 **기계 테스트하지 않았습니다**. GUI 자동화 수단이 없어 수동 승인이 필요합니다.
- 테스트 작업 공간 `PromptEnhacerProject/`는 `.gitignore`에 포함되어 있어 새로 클론한 환경에는 테스트 스크립트가 없으며, 추가하기 전에는 `npm test`를 실행할 수 없습니다.
- 가드는 방어적 조치입니다. 런타임 마커를 내보내는 별도의 로컬 플러그인 `think-language-temperature`는 수정하지 않습니다.
- 로컬 플러그인을 로드하기 전에 사용 중인 Desktop 빌드가 서드파티 GUI 플러그인을 거부하지 않는지 확인하십시오(Settings > Extensions > Plugins).