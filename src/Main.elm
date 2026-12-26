port module Main exposing (main)

import Browser
import Browser.Events
import Html exposing (Html, a, button, div, h1, h2, img, input, kbd, label, li, p, section, span, text, ul)
import Html.Attributes exposing (alt, attribute, autocomplete, checked, class, disabled, href, id, placeholder, rel, spellcheck, src, target, type_, value)
import Html.Events exposing (on, onCheck, onClick, onInput)
import Json.Decode as D
import Json.Encode as E
import Time


port toScene : E.Value -> Cmd msg


port fromScene : (D.Value -> msg) -> Sub msg


port openUrl : String -> Cmd msg


port navigate : String -> Cmd msg


port setMode : String -> Cmd msg


port enableGyro : String -> Cmd msg


port setRain : Bool -> Cmd msg


port setTheme : String -> Cmd msg



-- Model


type Phase
    = Attract
    | Entering
    | Inside
    | Blue


type Mode
    = ThreeD
    | Flat


type Theme
    = Matrix
    | Dark
    | Light


type Status
    = Failed String
    | Ready Catalog


type alias App =
    { id : String
    , title : String
    , description : String
    , url : String
    , icon : String
    , favicon : String
    , groupTitle : String
    , links : List Link
    }


type alias Link =
    { title : String
    , description : String
    , url : String
    }


type alias Category =
    { id : String
    , label : String
    , icon : String
    , tier : Int
    , apps : List App
    }


type alias Catalog =
    { title : String
    , subtitle : String
    , blurb : String
    , email : Maybe String
    , scene : Maybe String
    , matrixRain : Bool
    , categories : List Category
    }


type alias Flags =
    { flat : Bool
    , webgl : Bool
    , touch : Bool
    , scene : Maybe String
    , catalog : String
    , reducedMotion : Bool
    , rain : Bool
    , rainEnabled : Bool
    , theme : String
    }


type alias Model =
    { status : Status
    , phase : Phase
    , mode : Mode
    , theme : Theme
    , touch : Bool
    , sceneOverride : Maybe String
    , idle : Int
    , hintMove : Bool
    , note : Maybe String
    , noteTtl : Int
    , reducedMotion : Bool
    , rain : Bool
    , rainEnabled : Bool
    , settingsOpen : Bool
    , query : String
    , group : Maybe App
    }


init : Flags -> ( Model, Cmd Msg )
init flags =
    let
        decoded =
            if String.isEmpty flags.catalog then
                Nothing

            else
                Result.toMaybe (D.decodeString catalogDecoder flags.catalog)

        status =
            case decoded of
                Just catalog ->
                    Ready catalog

                Nothing ->
                    Failed "no catalog"

        model =
            { status = status
            , phase = Attract
            , mode =
                if flags.flat || not flags.webgl then
                    Flat

                else
                    ThreeD
            , theme = themeFromString flags.theme
            , touch = flags.touch
            , sceneOverride = flags.scene
            , idle = 0
            , hintMove = False
            , note = Nothing
            , noteTtl = 0
            , reducedMotion = flags.reducedMotion
            , rain = flags.rain
            , rainEnabled = flags.rainEnabled
            , settingsOpen = False
            , query = ""
            , group = Nothing
            }
    in
    ( model
    , case decoded of
        Just catalog ->
            Cmd.batch (setRain flags.rain :: toScene (encodeCatalog catalog) :: sceneCmd model catalog)

        Nothing ->
            setRain flags.rain
    )


themeFromString : String -> Theme
themeFromString raw =
    case raw of
        "dark" ->
            Dark

        "light" ->
            Light

        _ ->
            Matrix


themeToString : Theme -> String
themeToString theme =
    case theme of
        Matrix ->
            "matrix"

        Dark ->
            "dark"

        Light ->
            "light"



-- Update


type Msg
    = Scene D.Value
    | Tick
    | ToggleMode
    | ToggleSettings
    | CloseSettings
    | SetTheme Theme
    | ToggleRain
    | SetQuery String
    | ClearQuery
    | CloseGroup
    | EscapePressed
    | DismissBlue
    | Touch String Bool
    | EnableGyro


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        ToggleSettings ->
            ( { model | settingsOpen = not model.settingsOpen }, Cmd.none )

        CloseSettings ->
            ( { model | settingsOpen = False }, Cmd.none )

        SetTheme next ->
            ( { model | theme = next }, setTheme (themeToString next) )

        ToggleRain ->
            if model.rainEnabled && not model.reducedMotion && model.theme == Matrix then
                let
                    next =
                        not model.rain
                in
                ( { model | rain = next }, setRain next )

            else
                ( model, Cmd.none )

        SetQuery q ->
            ( { model | query = q }, Cmd.none )

        CloseGroup ->
            ( { model | group = Nothing }, Cmd.none )

        ClearQuery ->
            ( { model | query = "" }, Cmd.none )

        EscapePressed ->
            if model.mode == Flat then
                if model.settingsOpen then
                    ( { model | settingsOpen = False }, Cmd.none )

                else if not (String.isEmpty model.query) then
                    ( { model | query = "" }, Cmd.none )

                else
                    ( model, Cmd.none )

            else
                ( model, Cmd.none )

        ToggleMode ->
            case model.mode of
                ThreeD ->
                    ( { model | mode = Flat, settingsOpen = False }, setMode "flat" )

                Flat ->
                    ( { model | mode = ThreeD, settingsOpen = False }
                    , Cmd.batch
                        (setMode "three"
                            :: (case model.status of
                                    Ready catalog ->
                                        let
                                            baseCmds =
                                                toScene (encodeCatalog catalog) :: sceneCmd model catalog

                                            enterCmds =
                                                case model.phase of
                                                    Inside ->
                                                        [ toScene encodeEnterInstant ]

                                                    Entering ->
                                                        [ toScene encodeEnterInstant ]

                                                    _ ->
                                                        []
                                        in
                                        baseCmds ++ enterCmds

                                    _ ->
                                        []
                               )
                        )
                    )

        Tick ->
            let
                idle =
                    model.idle + 1

                hint =
                    model.hintMove
                        || (model.mode == ThreeD && idle >= 30 && (model.phase == Entering || model.phase == Inside))

                noteTtl =
                    max 0 (model.noteTtl - 1)
            in
            ( { model
                | idle = idle
                , hintMove = hint
                , noteTtl = noteTtl
                , note =
                    if noteTtl == 0 then
                        Nothing

                    else
                        model.note
              }
            , Cmd.none
            )

        DismissBlue ->
            ( { model | phase = Attract }, toScene (E.object [ ( "type", E.string "reset" ) ]) )

        EnableGyro ->
            ( model, enableGyro "" )

        Touch key down ->
            ( { model | idle = 0, hintMove = False }
            , toScene
                (E.object
                    [ ( "type", E.string "input" )
                    , ( "key", E.string key )
                    , ( "down", E.bool down )
                    ]
                )
            )

        Scene value ->
            case D.decodeValue sceneDecoder value of
                Ok event ->
                    handleScene event model

                Err _ ->
                    ( model, Cmd.none )


handleScene : SceneEvent -> Model -> ( Model, Cmd Msg )
handleScene event model =
    case event of
        Pill "red" ->
            ( { model | phase = Entering, idle = 0, hintMove = False }
            , toScene (toSceneE "enter")
            )

        Pill "blue" ->
            ( { model | phase = Blue }, Cmd.none )

        Pill _ ->
            ( model, Cmd.none )

        Open appId ->
            openApp appId model

        Login ->
            ( model, navigate "/login" )

        Hovered _ ->
            ( model, Cmd.none )

        SceneReady ->
            ( model, Cmd.none )

        Entered ->
            ( { model | phase = Inside, idle = 0, hintMove = False }, Cmd.none )

        Active ->
            ( { model | idle = 0, hintMove = False }, Cmd.none )

        Note message ->
            ( { model | note = Just message, noteTtl = 7 }, Cmd.none )

        NoGl ->
            ( { model | mode = Flat }, Cmd.none )


toSceneE : String -> E.Value
toSceneE kind =
    E.object [ ( "type", E.string kind ) ]


encodeEnterInstant : E.Value
encodeEnterInstant =
    E.object
        [ ( "type", E.string "enter" )
        , ( "instant", E.bool True )
        ]


effectiveRain : Model -> Bool
effectiveRain model =
    model.rain && not model.reducedMotion && model.theme == Matrix


loggedIn : Model -> Bool
loggedIn model =
    case model.status of
        Ready catalog ->
            catalog.email /= Nothing

        _ ->
            False


sceneCmd : Model -> Catalog -> List (Cmd Msg)
sceneCmd model catalog =
    toScene (encodeAuth model)
        :: (case ( model.sceneOverride, catalog.scene ) of
                ( Just sceneId, _ ) ->
                    [ toScene (encodeScene sceneId) ]

                ( Nothing, Just sceneId ) ->
                    [ toScene (encodeScene sceneId) ]

                _ ->
                    []
           )


openApp : String -> Model -> ( Model, Cmd Msg )
openApp appId model =
    case model.status of
        Ready catalog ->
            let
                selected =
                    catalog.categories
                        |> List.concatMap .apps
                        |> List.filter (\app -> app.id == appId)
                        |> List.head
            in
            case selected of
                Just app ->
                    if List.isEmpty app.links then
                        ( model, openUrl app.url )

                    else
                        ( { model | group = Just app }, Cmd.none )

                Nothing ->
                    ( model, Cmd.none )

        _ ->
            ( model, Cmd.none )



-- Subscriptions


subscriptions : Model -> Sub Msg
subscriptions model =
    Sub.batch
        [ fromScene Scene
        , Time.every 1000 (\_ -> Tick)
        , if model.mode == Flat then
            Browser.Events.onKeyDown escapeDecoder

          else
            Sub.none
        ]


escapeDecoder : D.Decoder Msg
escapeDecoder =
    D.field "key" D.string
        |> D.andThen
            (\key ->
                if key == "Escape" then
                    D.succeed EscapePressed

                else
                    D.fail "ignore"
            )



-- View


view : Model -> Html Msg
view model =
    case model.mode of
        Flat ->
            viewFlat model

        ThreeD ->
            div [ class "wttm scanlines vignette" ]
                [ Html.node "wttm-scene" [ class "scene" ] []
                , viewOverlay model
                , Maybe.withDefault (text "") (Maybe.map viewGroupDialog model.group)
                ]


viewOverlay : Model -> Html Msg
viewOverlay model =
    div [ class "overlay" ]
        [ viewToggle model
        , viewHud model
        , viewCrosshair model
        , viewStatus model
        , viewNote model
        , viewFooter model
        , viewTouch model
        , viewBlue model
        ]


viewToggle : Model -> Html Msg
viewToggle model =
    button [ class "toggle", type_ "button", onClick ToggleMode ]
        [ text
            (case model.mode of
                Flat ->
                    "Enter the Matrix"

                ThreeD ->
                    "Simple view"
            )
        ]


viewCrosshair : Model -> Html Msg
viewCrosshair model =
    case model.phase of
        Entering ->
            div [ class "crosshair" ] []

        Inside ->
            div [ class "crosshair" ] []

        _ ->
            text ""


viewNote : Model -> Html Msg
viewNote model =
    case model.note of
        Just message ->
            div [ class "note" ] [ text message ]

        Nothing ->
            text ""


viewHud : Model -> Html Msg
viewHud model =
    let
        ( title, subtitle, blurb ) =
            case model.status of
                Ready catalog ->
                    ( catalog.title, catalog.subtitle, catalog.blurb )

                _ ->
                    ( "Welcome To The Matrix", "Wake up.", "" )

        who =
            case model.status of
                Ready catalog ->
                    catalog.email
                        |> Maybe.map (\email -> span [ class "who" ] [ text ("signed in as " ++ email) ])
                        |> Maybe.withDefault (text "")

                _ ->
                    text ""
    in
    div [ class "hud" ]
        [ h1 [] [ text title ]
        , p [ class "subtitle" ] [ text subtitle ]
        , if String.isEmpty blurb then
            text ""

          else
            p [ class "blurb" ] [ text blurb ]
        , who
        ]


viewStatus : Model -> Html Msg
viewStatus model =
    case model.status of
        Failed why ->
            div [ class "status error" ] [ text ("signal lost · " ++ why) ]

        Ready _ ->
            text ""


viewFooter : Model -> Html Msg
viewFooter model =
    case model.phase of
        Blue ->
            text ""

        Attract ->
            div [ class "footer" ]
                [ div [ class "keys" ]
                    [ span [] [ text "choose a pill to wake up" ] ]
                , viewColophon True model
                ]

        _ ->
            div [ class "footer" ]
                [ div
                    [ class
                        (if model.hintMove then
                            "keys hint"

                         else
                            "keys"
                        )
                    ]
                    (if model.touch then
                        [ span [] [ text "swipe to look · tap to open" ] ]

                     else
                        [ span [] [ kbd [] [ text "W A S D" ], text " ", kbd [] [ text "↑ ↓ ← →" ], text " move" ]
                        , span [] [ kbd [] [ text "mouse" ], text " look" ]
                        , span [] [ kbd [] [ text "click" ], text " open" ]
                        , span [] [ kbd [] [ text "Esc" ], text " release" ]
                        ]
                    )
                , viewColophon True model
                ]


viewColophon : Bool -> Model -> Html Msg
viewColophon showAuth model =
    div [ class "colophon" ]
        ([ a [ class "brand", href "https://github.com/ananthb/wttm", target "_blank", rel "noopener noreferrer" ] [ text "wttm" ]
         , a [ class "license", href "https://github.com/ananthb/wttm/blob/main/LICENSE", target "_blank", rel "noopener noreferrer" ] [ text "AGPL-3.0" ]
         ]
            ++ (if showAuth then
                    [ viewAuth model ]

                else
                    []
               )
        )


viewAuth : Model -> Html Msg
viewAuth model =
    if loggedIn model then
        a [ class "auth", href "/logout" ] [ text "log out" ]

    else
        a [ class "auth", href "/login" ] [ text "log in" ]


viewTouch : Model -> Html Msg
viewTouch model =
    if model.touch && model.mode == ThreeD && (model.phase == Entering || model.phase == Inside) then
        div [ class "touch" ]
            [ button
                [ class "pad up", type_ "button", onPointer "pointerdown" (Touch "KeyW" True), onPointer "pointerup" (Touch "KeyW" False), onPointer "pointerleave" (Touch "KeyW" False), onPointer "pointercancel" (Touch "KeyW" False) ]
                [ text "▲" ]
            , button
                [ class "pad left", type_ "button", onPointer "pointerdown" (Touch "KeyA" True), onPointer "pointerup" (Touch "KeyA" False), onPointer "pointerleave" (Touch "KeyA" False), onPointer "pointercancel" (Touch "KeyA" False) ]
                [ text "◀" ]
            , button
                [ class "pad right", type_ "button", onPointer "pointerdown" (Touch "KeyD" True), onPointer "pointerup" (Touch "KeyD" False), onPointer "pointerleave" (Touch "KeyD" False), onPointer "pointercancel" (Touch "KeyD" False) ]
                [ text "▶" ]
            , button
                [ class "pad down", type_ "button", onPointer "pointerdown" (Touch "KeyS" True), onPointer "pointerup" (Touch "KeyS" False), onPointer "pointerleave" (Touch "KeyS" False), onPointer "pointercancel" (Touch "KeyS" False) ]
                [ text "▼" ]
            , button [ class "gyro", type_ "button", onClick EnableGyro ] [ text "enable tilt" ]
            ]

    else
        text ""


onPointer : String -> Msg -> Html.Attribute Msg
onPointer name msg =
    on name (D.succeed msg)


viewBlue : Model -> Html Msg
viewBlue model =
    case model.phase of
        Blue ->
            div [ class "blue" ]
                [ div [ class "card" ]
                    [ h2 [] [ text "The story ends" ]
                    , p []
                        [ text
                            "You wake up in your bed and believe whatever you want to believe. Ignorance is bliss."
                        ]
                    , button [ type_ "button", onClick DismissBlue ] [ text "Take the red pill" ]
                    ]
                ]

        _ ->
            text ""


viewFlat : Model -> Html Msg
viewFlat model =
    div [ class "flat" ]
        [ if model.theme == Matrix then
            Html.node "canvas" [ class "rain", attribute "aria-hidden" "true" ] []

          else
            text ""
        , div [ class "flat-inner" ]
            [ div [ class "flat-head" ]
                [ viewHud model
                , div [ class "flat-actions" ]
                    [ viewAuth model
                    , viewSettingsMenu model
                    , viewToggle model
                    ]
                ]
            , viewSearchBar model
            , viewStatus model
            , viewFlatBody model
            , div [ class "flat-footer" ] [ viewColophon False model ]
            ]
        ]


viewSearchBar : Model -> Html Msg
viewSearchBar model =
    case model.status of
        Ready catalog ->
            if List.isEmpty catalog.categories then
                text ""

            else
                div [ class "search-bar" ]
                    [ div [ class "search-wrap" ]
                        [ span [ class "search-icon", attribute "aria-hidden" "true" ] [ text "⌕" ]
                        , input
                            [ id "flat-search"
                            , class "search-input"
                            , type_ "search"
                            , placeholder "Filter apps, descriptions, or groups…"
                            , value model.query
                            , onInput SetQuery
                            , autocomplete False
                            , spellcheck False
                            , attribute "aria-label" "Filter apps"
                            ]
                            []
                        , if String.isEmpty model.query then
                            kbd [ class "search-kbd", attribute "aria-hidden" "true" ] [ text "/" ]

                          else
                            button
                                [ class "search-clear"
                                , type_ "button"
                                , onClick ClearQuery
                                , attribute "aria-label" "Clear filter"
                                ]
                                [ text "×" ]
                        ]
                    ]

        _ ->
            text ""


viewSettingsMenu : Model -> Html Msg
viewSettingsMenu model =
    div [ class "settings-wrap" ]
        [ viewSettingsButton model
        , if model.settingsOpen then
            div [ class "settings-backdrop", onClick CloseSettings ] []

          else
            text ""
        , viewSettings model
        ]


viewSettingsButton : Model -> Html Msg
viewSettingsButton model =
    button
        [ class "settings-button"
        , type_ "button"
        , onClick ToggleSettings
        , attribute "aria-label" "Settings"
        , attribute "aria-expanded"
            (if model.settingsOpen then
                "true"

             else
                "false"
            )
        ]
        [ text "⚙" ]


viewSettings : Model -> Html Msg
viewSettings model =
    if not model.settingsOpen then
        text ""

    else
        div
            [ class "settings"
            , attribute "role" "dialog"
            , attribute "aria-label" "Display settings"
            ]
            [ div [ class "setting-group" ]
                [ span [ class "setting-label" ] [ text "Theme" ]
                , div [ class "theme-switcher", attribute "role" "group", attribute "aria-label" "Theme" ]
                    [ viewThemeOption model Matrix "Matrix"
                    , viewThemeOption model Dark "Dark"
                    , viewThemeOption model Light "Light"
                    ]
                ]
            , div [ class "setting-divider" ] []
            , if model.rainEnabled then
                label [ class "setting" ]
                    [ input
                        [ type_ "checkbox"
                        , checked (effectiveRain model)
                        , disabled (model.reducedMotion || model.theme /= Matrix)
                        , onCheck (\_ -> ToggleRain)
                        ]
                        []
                    , span [] [ text "Matrix rain" ]
                    ]

              else
                p [ class "setting-hint" ] [ text "Matrix rain is off for this site." ]
            , if model.reducedMotion then
                p [ class "setting-hint" ] [ text "Off: your system asks for reduced motion." ]

              else if model.rainEnabled && model.theme /= Matrix then
                p [ class "setting-hint" ] [ text "Available in Matrix theme." ]

              else
                text ""
            ]


viewThemeOption : Model -> Theme -> String -> Html Msg
viewThemeOption model targetTheme labelText =
    let
        active =
            model.theme == targetTheme
    in
    button
        [ class
            (if active then
                "theme-option active"

             else
                "theme-option"
            )
        , type_ "button"
        , onClick (SetTheme targetTheme)
        , attribute "aria-pressed"
            (if active then
                "true"

             else
                "false"
            )
        ]
        [ text labelText ]


viewFlatBody : Model -> Html Msg
viewFlatBody model =
    case model.status of
        Ready catalog ->
            let
                trimmed =
                    String.trim model.query

                filtered =
                    filterCategories trimmed catalog.categories
            in
            if List.isEmpty filtered && not (String.isEmpty trimmed) then
                div [ class "flat-empty" ]
                    [ p [] [ text ("No apps match \"" ++ trimmed ++ "\".") ]
                    , button [ class "empty-clear", type_ "button", onClick ClearQuery ] [ text "Clear filter" ]
                    ]

            else
                div [ class "flat-catalog" ] (List.map viewFlatCategory filtered)

        _ ->
            text ""


filterCategories : String -> List Category -> List Category
filterCategories rawQuery categories =
    let
        q =
            String.toLower (String.trim rawQuery)
    in
    if String.isEmpty q then
        categories

    else
        List.filterMap
            (\category ->
                if String.contains q (String.toLower category.label) then
                    Just category

                else
                    let
                        matchedApps =
                            List.filterMap (matchApp q) category.apps
                    in
                    if List.isEmpty matchedApps then
                        Nothing

                    else
                        Just { category | apps = matchedApps }
            )
            categories


matchApp : String -> App -> Maybe App
matchApp q app =
    let
        matches item =
            String.contains q (String.toLower item.title)
                || String.contains q (String.toLower item.description)

        links =
            List.filter matches app.links
    in
    if matches app || String.contains q (String.toLower app.groupTitle) then
        Just app

    else if List.isEmpty links then
        Nothing

    else
        Just { app | links = links }


viewFlatCategory : Category -> Html Msg
viewFlatCategory category =
    section [ class "flat-category" ]
        [ div [ class "category-head" ]
            [ div [ class "category-title" ]
                [ if String.isEmpty category.icon then
                    text ""

                  else
                    span [ class "category-icon", attribute "aria-hidden" "true" ] [ text category.icon ]
                , h2 [] [ text category.label ]
                ]
            , span [ class "category-count" ] [ text (String.fromInt (List.length category.apps)) ]
            ]
        , ul [] (List.map viewAppCard category.apps)
        ]


viewAppCard : App -> Html Msg
viewAppCard app =
    if List.isEmpty app.links then
        li [ class "card" ]
            [ a
                [ class "card-link"
                , href app.url
                , target "_blank"
                , rel "noopener noreferrer"
                ]
                (cardContent app [ span [ class "card-arrow", attribute "aria-hidden" "true" ] [ text "↗" ] ])
            ]

    else
        li [ class "card card-group" ]
            [ div [ class "card-link" ] (cardContent app [])
            , viewLinks app.links
            ]


cardContent : App -> List (Html Msg) -> List (Html Msg)
cardContent app arrow =
    [ viewCardIcon app
    , div [ class "card-content" ]
        [ div [ class "card-title-row" ]
            (span [ class "card-title" ] [ text app.title ] :: arrow)
        , if String.isEmpty app.description then
            text ""

          else
            p [ class "card-desc" ] [ text app.description ]
        ]
    ]


viewLinks : List Link -> Html Msg
viewLinks links =
    div [ class "group-links" ]
        (List.map
            (\link ->
                a
                    [ href link.url
                    , target "_blank"
                    , rel "noopener noreferrer"
                    , attribute "title" link.description
                    ]
                    [ text link.title, span [ attribute "aria-hidden" "true" ] [ text "↗" ] ]
            )
            links
        )


viewGroupDialog : App -> Html Msg
viewGroupDialog app =
    Html.node "dialog"
        [ class "group-dialog"
        , attribute "aria-labelledby" "group-title"
        , on "close" (D.succeed CloseGroup)
        ]
        [ h2 [ id "group-title" ] [ text app.title ]
        , viewLinks app.links
        , button [ type_ "button", onClick CloseGroup ] [ text "Close" ]
        ]


viewCardIcon : App -> Html Msg
viewCardIcon app =
    let
        iconUrl =
            resolveIconUrl app.icon

        faviconTrimmed =
            String.trim app.favicon

        faviconUrl =
            if String.isEmpty faviconTrimmed then
                Nothing

            else
                Just (Maybe.withDefault faviconTrimmed (resolveIconUrl faviconTrimmed))

        imgSource =
            case faviconUrl of
                Just u ->
                    Just u

                Nothing ->
                    case iconUrl of
                        Just u ->
                            Just u

                        Nothing ->
                            let
                                host =
                                    hostOf app.url
                            in
                            if String.isEmpty host || localHost host then
                                Nothing

                            else
                                Just (originOf app.url ++ "/favicon.ico")

        fallback =
            case iconUrl of
                Nothing ->
                    if String.isEmpty (String.trim app.icon) then
                        span [ class "card-fallback", attribute "aria-hidden" "true" ] [ text (initialFor app.title) ]

                    else
                        span [ class "card-emoji", attribute "aria-hidden" "true" ] [ text app.icon ]

                Just _ ->
                    span [ class "card-fallback", attribute "aria-hidden" "true" ] [ text (initialFor app.title) ]
    in
    span [ class "card-icon" ]
        [ fallback
        , case imgSource of
            Just source ->
                img
                    [ class "card-favicon"
                    , src source
                    , alt ""
                    , attribute "loading" "lazy"
                    ]
                    []

            Nothing ->
                text ""
        ]


resolveIconUrl : String -> Maybe String
resolveIconUrl raw =
    let
        s =
            String.trim raw
    in
    if String.startsWith "di:" s then
        let
            slug =
                String.dropLeft 3 s
        in
        if String.isEmpty slug then
            Nothing

        else
            Just ("https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons/svg/" ++ slug ++ ".svg")

    else if String.startsWith "sh:" s then
        let
            slug =
                String.dropLeft 3 s
        in
        if String.isEmpty slug then
            Nothing

        else
            Just ("https://cdn.jsdelivr.net/gh/selfhst/icons/svg/" ++ slug ++ ".svg")

    else if String.startsWith "si:" s then
        let
            slug =
                String.dropLeft 3 s
        in
        if String.isEmpty slug then
            Nothing

        else
            Just ("https://cdn.simpleicons.org/" ++ slug)

    else if String.startsWith "http://" s || String.startsWith "https://" s then
        Just s

    else
        Nothing


initialFor : String -> String
initialFor title =
    let
        trimmed =
            String.trim title
    in
    if String.isEmpty trimmed then
        "•"

    else
        String.toUpper (String.left 1 trimmed)


originOf : String -> String
originOf url =
    case String.split "://" url of
        scheme :: rest :: _ ->
            scheme ++ "://" ++ (rest |> String.split "/" |> List.head |> Maybe.withDefault rest)

        _ ->
            ""


hostOf : String -> String
hostOf url =
    case String.split "://" url of
        _ :: rest :: _ ->
            rest
                |> String.split "/"
                |> List.head
                |> Maybe.withDefault rest
                |> String.split ":"
                |> List.head
                |> Maybe.withDefault ""

        _ ->
            ""


-- A favicon fetched from a tailnet or LAN host is a request to the local
-- network, which browsers flag, so those keep the emoji (a catalog `favicon`
-- still overrides).
localHost : String -> Bool
localHost host =
    let
        h =
            String.toLower host

        suffix =
            List.any (\s -> String.endsWith s h)
                [ ".local", ".localdomain", ".internal", ".lan", ".home.arpa", ".ts.net", ".tailscale.net" ]
    in
    suffix || privateIp (String.split "." h)


privateIp : List String -> Bool
privateIp octets =
    case octets of
        "10" :: _ ->
            True

        "127" :: _ ->
            True

        "0" :: _ ->
            True

        "192" :: "168" :: _ ->
            True

        "169" :: "254" :: _ ->
            True

        "172" :: second :: _ ->
            inRange 16 31 second

        "100" :: second :: _ ->
            inRange 64 127 second

        _ ->
            False


inRange : Int -> Int -> String -> Bool
inRange lo hi raw =
    case String.toInt raw of
        Just n ->
            n >= lo && n <= hi

        Nothing ->
            False



-- Decoders / encoders


catalogDecoder : D.Decoder Catalog
catalogDecoder =
    D.map7 Catalog
        (D.field "title" D.string)
        (D.field "subtitle" D.string)
        (D.oneOf [ D.field "blurb" D.string, D.succeed "" ])
        (D.maybe (D.field "email" D.string))
        (D.oneOf [ D.field "scene" D.string |> D.map Just, D.succeed Nothing ])
        (D.oneOf [ D.field "matrixRain" D.bool, D.succeed True ])
        (D.field "categories" (D.list categoryDecoder))


categoryDecoder : D.Decoder Category
categoryDecoder =
    D.map5 Category
        (D.field "id" D.string)
        (D.field "label" D.string)
        (D.oneOf [ D.field "icon" D.string, D.succeed "" ])
        (D.oneOf [ D.field "tier" D.int, D.succeed 0 ])
        (D.field "apps" (D.list appDecoder))


appDecoder : D.Decoder App
appDecoder =
    D.map8 App
        (D.field "id" D.string)
        (D.field "title" D.string)
        (D.oneOf [ D.field "description" D.string, D.succeed "" ])
        (D.oneOf [ D.field "url" D.string, D.succeed "" ])
        (D.oneOf [ D.field "icon" D.string, D.succeed "" ])
        (D.oneOf [ D.field "favicon" D.string, D.succeed "" ])
        (D.oneOf [ D.field "groupTitle" D.string, D.succeed "" ])
        (D.oneOf [ D.field "apps" (D.list linkDecoder), D.succeed [] ])
        |> D.andThen
            (\app ->
                if List.isEmpty app.links && String.isEmpty app.url then
                    D.fail "Missing app URL or group links"

                else
                    D.succeed app
            )


linkDecoder : D.Decoder Link
linkDecoder =
    D.map3 Link
        (D.field "title" D.string)
        (D.oneOf [ D.field "description" D.string, D.succeed "" ])
        (D.field "url" D.string)


type SceneEvent
    = Pill String
    | Open String
    | Login
    | Hovered String
    | SceneReady
    | Entered
    | Active
    | Note String
    | NoGl


sceneDecoder : D.Decoder SceneEvent
sceneDecoder =
    D.field "type" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "pill" ->
                        D.map Pill (D.field "pill" D.string)

                    "open" ->
                        D.map Open (D.field "id" D.string)

                    "login" ->
                        D.succeed Login

                    "hover" ->
                        D.map Hovered (D.field "id" D.string)

                    "ready" ->
                        D.succeed SceneReady

                    "entered" ->
                        D.succeed Entered

                    "active" ->
                        D.succeed Active

                    "note" ->
                        D.map Note (D.field "text" D.string)

                    "nogl" ->
                        D.succeed NoGl

                    _ ->
                        D.fail ("unknown scene event: " ++ kind)
            )


encodeCatalog : Catalog -> E.Value
encodeCatalog catalog =
    E.object
        [ ( "type", E.string "catalog" )
        , ( "title", E.string catalog.title )
        , ( "categories", E.list encodeCategory catalog.categories )
        ]


encodeCategory : Category -> E.Value
encodeCategory category =
    E.object
        [ ( "id", E.string category.id )
        , ( "label", E.string category.label )
        , ( "tier", E.int category.tier )
        , ( "apps", E.list encodeApp category.apps )
        ]


encodeApp : App -> E.Value
encodeApp app =
    E.object
        ([ ( "id", E.string app.id )
         , ( "title", E.string app.title )
         , ( "description", E.string app.description )
         , ( "icon", E.string app.icon )
         , ( "group", E.bool (not (List.isEmpty app.links)) )
         ]
            ++ (if String.isEmpty app.favicon then
                    []

                else
                    [ ( "favicon", E.string app.favicon ) ]
               )
        )


encodeScene : String -> E.Value
encodeScene sceneId =
    E.object [ ( "type", E.string "scene" ), ( "id", E.string sceneId ) ]


encodeAuth : Model -> E.Value
encodeAuth model =
    E.object
        [ ( "type", E.string "auth" )
        , ( "loggedIn", E.bool (loggedIn model) )
        ]


main : Program Flags Model Msg
main =
    Browser.element
        { init = init
        , update = update
        , subscriptions = subscriptions
        , view = view
        }
